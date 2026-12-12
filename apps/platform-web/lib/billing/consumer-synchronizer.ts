import "server-only";

import { isTerminalConsumerSubscriptionStatus } from "@math-vocabulary-hunt/platform-core";

import type { ConsumerBillingConfiguration } from "./consumer-config";
import {
  MATHNEXA_MONTHLY_AMOUNT,
  type ConsumerBillingCustomer,
  type ConsumerBillingInvoice,
  type ConsumerBillingSubscription
} from "./consumer-models";
import { emitBillingLifecycleEvent, redactProviderReference } from "./consumer-observability";
import type {
  SubscriptionSynchronizationSource,
  SupabaseConsumerBillingRepository
} from "./consumer-repository";
import { safeBillingLog } from "./security";

/**
 * Reasons an authoritative Stripe snapshot is refused before it can touch the
 * projection. Each is a manual-review class, never a silent revocation.
 */
export type SubscriptionValidationFailure =
  | "ownership_conflict"
  | "projection_conflict"
  | "unknown_subscription_status";

export function validateAuthoritativeSubscription(input: Readonly<{
  subscription: ConsumerBillingSubscription;
  customer: ConsumerBillingCustomer;
  ownerUserId: string;
  customerId: string;
  config: ConsumerBillingConfiguration;
}>): SubscriptionValidationFailure | null {
  const { subscription, customer, config } = input;
  const expectedLivemode = config.stripeMode === "live";
  if (customer.deleted || customer.livemode !== expectedLivemode || customer.ownerUserId !== input.ownerUserId ||
    subscription.ownerUserId !== input.ownerUserId || subscription.customerId !== input.customerId) {
    return "ownership_conflict";
  }
  if (subscription.status === null) return "unknown_subscription_status";
  const price = subscription.price;
  if (!price || subscription.livemode !== expectedLivemode || price.livemode !== expectedLivemode ||
    subscription.quantity !== 1 || !config.acceptedPriceIds.includes(price.id) ||
    price.productId !== config.productId || price.currency !== "usd" ||
    price.interval !== "month" || price.intervalCount !== 1 || price.usageType !== "licensed" ||
    (price.id === config.priceId && price.amountMinorUnits !== MATHNEXA_MONTHLY_AMOUNT)) {
    return "projection_conflict";
  }
  if ((subscription.status === "active" || subscription.status === "trialing") && !subscription.currentPeriodEnd) {
    return "projection_conflict";
  }
  return null;
}

export type SubscriptionSynchronizationRequest = Readonly<{
  source: SubscriptionSynchronizationSource;
  /** Required for webhook synchronization, null otherwise. */
  eventRecordId: string | null;
  eventType: string | null;
  /** Authority timestamp: event.created for webhooks, fetch time otherwise. */
  observedAt: string;
  ownerUserId: string;
  customerId: string;
  subscription: ConsumerBillingSubscription;
  latestInvoice: ConsumerBillingInvoice | null;
  config: ConsumerBillingConfiguration;
  repository: SupabaseConsumerBillingRepository;
  correlationId: string;
}>;

/**
 * The event type the database synchronizer sees for a paid invoice of $0 (the
 * trial's first invoice). The synchronizer treats "invoice.paid" as payment
 * evidence and stamps the subscription's first payment from it, so a $0 trial
 * invoice used to count as the first payment: a declined first real charge then
 * looked like a renewal failure and received renewal grace, about a week of
 * unpaid access. Under this type the invoice is applied as an ordinary snapshot
 * (status, period, trial) with no payment evidence, so only money actually
 * collected starts the paid relationship. Renewal grace for customers who have
 * paid is unchanged, and an invoice of unknown amount is still treated as paid.
 */
export const ZERO_AMOUNT_INVOICE_EVENT_TYPE = "invoice.paid.zero_amount";

function projectionEventType(request: SubscriptionSynchronizationRequest): string | null {
  const { eventType, latestInvoice, subscription } = request;
  const paidEvent = eventType === "invoice.paid" || eventType === "invoice.payment_succeeded";
  const zeroInvoice = latestInvoice !== null && latestInvoice.subscriptionId === subscription.id &&
    latestInvoice.amountPaidMinorUnits === 0;
  return paidEvent && zeroInvoice ? ZERO_AMOUNT_INVOICE_EVENT_TYPE : eventType;
}

export const SYNCHRONIZATION_NON_STATE_RESULTS = new Set([
  "stale_ignored",
  "superseded_ignored",
  "conflicting_current_subscription",
  "trial_shape_conflict"
]);

/**
 * Applies one authoritative subscription snapshot through the canonical
 * database synchronizer and reports it. Returns the projected entitlement state
 * or one of the non-state results above.
 */
/** The paid time of an invoice that is genuine payment evidence for this subscription, else null. */
function paymentEvidence(subscription: ConsumerBillingSubscription, latestInvoice: ConsumerBillingInvoice | null): string | null {
  return latestInvoice && latestInvoice.paid && latestInvoice.subscriptionId === subscription.id &&
    (latestInvoice.amountPaidMinorUnits === null || latestInvoice.amountPaidMinorUnits > 0)
    ? latestInvoice.paidAt
    : null;
}

export async function synchronizeConsumerSubscription(request: SubscriptionSynchronizationRequest): Promise<string> {
  const { subscription, latestInvoice } = request;
  const paidEvidence = paymentEvidence(subscription, latestInvoice);
  const eventType = projectionEventType(request);
  const state = await request.repository.synchronizeSubscription({
    source: request.source,
    eventRecordId: request.eventRecordId,
    eventType,
    observedAt: request.observedAt,
    ownerUserId: request.ownerUserId,
    customerId: request.customerId,
    subscription,
    latestInvoicePaidAt: paidEvidence,
    graceDays: request.config.renewalGraceDays,
    emergencyDefaultDeny: request.config.emergencyDefaultDeny
  });
  const renewal = eventType === "invoice.paid" || eventType === "invoice.payment_succeeded";
  emitBillingLifecycleEvent(renewal ? "SUBSCRIPTION_RENEWAL_SYNCHRONIZED" : "SUBSCRIPTION_SYNCHRONIZED", {
    source: request.source,
    eventType: request.eventType,
    subscriptionSuffix: redactProviderReference(subscription.id),
    providerStatus: subscription.status,
    periodEnd: subscription.currentPeriodEnd,
    cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
    result: state
  }, request.correlationId);
  await recordSubscriptionConversions(request, state);
  return state;
}

/** Results that mean the provider itself is in a state a person must resolve. */
const CONVERSION_BLOCKING_RESULTS = new Set(["conflicting_current_subscription", "trial_shape_conflict"]);

/**
 * Google Ads conversion ledger (docs/google-ads-conversion-tracking.md). After
 * the projection, the same authoritative snapshot is offered to the ledger:
 * a subscription the provider reports as trialing is the trial start, and an
 * invoice that is paid, belongs to this subscription and carries a known
 * positive amount is a payment. The database function decides whether either is
 * a first and records each once, so webhooks, replays and reconciliation can
 * all arrive here, in any order, without counting twice.
 *
 * A stale or superseded snapshot is still offered: a first-payment event that
 * arrives after a newer event is ignored by the projection, but the payment is
 * no less real. Measurement must never disturb billing, so a failure is logged
 * and swallowed.
 */
async function recordSubscriptionConversions(request: SubscriptionSynchronizationRequest, state: string): Promise<void> {
  if (CONVERSION_BLOCKING_RESULTS.has(state)) return;
  const { subscription, latestInvoice } = request;
  const payment = latestInvoice && latestInvoice.paid && latestInvoice.subscriptionId === subscription.id &&
    typeof latestInvoice.amountPaidMinorUnits === "number" && latestInvoice.amountPaidMinorUnits > 0
    ? { paidAt: latestInvoice.paidAt ?? request.observedAt, amountPaidMinorUnits: latestInvoice.amountPaidMinorUnits }
    : null;
  if (!payment && subscription.status !== "trialing") return;
  try {
    const recorded = await request.repository.recordSubscriptionConversions({
      ownerUserId: request.ownerUserId,
      subscription,
      payment
    });
    if (recorded.length > 0) safeBillingLog("ads-conversion-recorded", { recorded: recorded.join(","), source: request.source });
  } catch {
    safeBillingLog("ads-conversion-record-failed", { source: request.source });
  }
}

export type CustomerSynchronizationRequest = Readonly<{
  source: SubscriptionSynchronizationSource;
  ownerUserId: string;
  customerId: string;
  customer: ConsumerBillingCustomer;
  subscriptions: readonly ConsumerBillingSubscription[];
  /** The subscription the triggering event named; synchronized last, with the event's bookkeeping. */
  primary: Readonly<{ subscription: ConsumerBillingSubscription; eventRecordId: string | null; eventType: string | null; observedAt: string }> | null;
  latestInvoice: ConsumerBillingInvoice | null;
  config: ConsumerBillingConfiguration;
  repository: SupabaseConsumerBillingRepository;
  correlationId: string;
  now?: Date;
}>;

export type CustomerSynchronizationResult = Readonly<{
  /** Result for the primary subscription, or for the live subscription when there is no primary. */
  state: string | null;
  states: Readonly<Record<string, string>>;
  skipped: Readonly<Record<string, SubscriptionValidationFailure>>;
}>;

/**
 * Synchronizes every subscription Stripe reports for one customer, terminal
 * ones first so a historical subscription that never received its final event
 * releases the "one current subscription" slot before the live one is written.
 * Snapshots that fail validation are reported and skipped, never projected.
 */
export async function synchronizeCustomerSubscriptions(request: CustomerSynchronizationRequest): Promise<CustomerSynchronizationResult> {
  const observedAt = (request.now ?? new Date()).toISOString();
  const primaryId = request.primary?.subscription.id ?? null;
  const ordered = [...request.subscriptions]
    .filter((subscription) => subscription.id !== primaryId)
    .sort((left, right) => {
      const leftTerminal = isTerminalConsumerSubscriptionStatus(left.status) ? 0 : 1;
      const rightTerminal = isTerminalConsumerSubscriptionStatus(right.status) ? 0 : 1;
      return leftTerminal - rightTerminal;
    });
  const states: Record<string, string> = {};
  const skipped: Record<string, SubscriptionValidationFailure> = {};
  for (const subscription of ordered) {
    const failure = validateAuthoritativeSubscription({
      subscription, customer: request.customer, ownerUserId: request.ownerUserId, customerId: request.customerId, config: request.config
    });
    if (failure) {
      skipped[subscription.id] = failure;
      if (failure === "unknown_subscription_status") {
        emitBillingLifecycleEvent("SUBSCRIPTION_STATUS_UNKNOWN", {
          subscriptionSuffix: redactProviderReference(subscription.id), source: request.source
        }, request.correlationId);
      }
      continue;
    }
    states[subscription.id] = await synchronizeConsumerSubscription({
      source: request.source === "webhook" ? "reconciliation" : request.source,
      eventRecordId: null,
      eventType: null,
      observedAt,
      ownerUserId: request.ownerUserId,
      customerId: request.customerId,
      subscription,
      latestInvoice: request.latestInvoice,
      config: request.config,
      repository: request.repository,
      correlationId: request.correlationId
    });
  }
  let state: string | null = null;
  if (request.primary) {
    const failure = validateAuthoritativeSubscription({
      subscription: request.primary.subscription, customer: request.customer, ownerUserId: request.ownerUserId, customerId: request.customerId, config: request.config
    });
    if (failure) {
      skipped[request.primary.subscription.id] = failure;
    } else {
      state = await synchronizeConsumerSubscription({
        source: request.source,
        eventRecordId: request.primary.eventRecordId,
        eventType: request.primary.eventType,
        observedAt: request.primary.observedAt,
        ownerUserId: request.ownerUserId,
        customerId: request.customerId,
        subscription: request.primary.subscription,
        latestInvoice: request.latestInvoice,
        config: request.config,
        repository: request.repository,
        correlationId: request.correlationId
      });
      states[request.primary.subscription.id] = state;
      await recordStalePaymentEvidence(request, state, observedAt);
    }
  } else {
    const live = request.subscriptions.filter((subscription) => !isTerminalConsumerSubscriptionStatus(subscription.status));
    const authoritative = live[0] ?? request.subscriptions[request.subscriptions.length - 1] ?? null;
    state = authoritative ? states[authoritative.id] ?? null : null;
  }
  return Object.freeze({ state, states: Object.freeze(states), skipped: Object.freeze(skipped) });
}

/**
 * A stale invoice.paid is still proof of payment.
 *
 * The database ignores a webhook snapshot older than the newest one it applied,
 * and returns before it reads any payment evidence. So when a first payment's
 * invoice.paid arrived (or was retried) after a newer subscription event, the
 * subscription never got `first_paid_at`, and a later renewal failure was
 * treated as a first-charge failure: no renewal grace for a paying customer.
 *
 * The event's own state change stays ignored (its receipt is already
 * `ignored`). What is recorded instead is the subscription snapshot this
 * request fetched from Stripe just now, as a reconciliation at fetch time,
 * carrying the invoice's paid time — exactly what the daily reconciliation
 * would apply, so it can never roll anything backwards — and the database
 * stamps first/last payment from it.
 */
async function recordStalePaymentEvidence(request: CustomerSynchronizationRequest, state: string, observedAt: string): Promise<void> {
  const primary = request.primary;
  if (!primary || state !== "stale_ignored" || request.source !== "webhook") return;
  if (primary.eventType !== "invoice.paid" && primary.eventType !== "invoice.payment_succeeded") return;
  if (!paymentEvidence(primary.subscription, request.latestInvoice)) return;
  const recorded = await synchronizeConsumerSubscription({
    source: "reconciliation",
    eventRecordId: null,
    eventType: null,
    observedAt,
    ownerUserId: request.ownerUserId,
    customerId: request.customerId,
    subscription: primary.subscription,
    latestInvoice: request.latestInvoice,
    config: request.config,
    repository: request.repository,
    correlationId: request.correlationId
  });
  safeBillingLog("stale-invoice-paid-evidence-recorded", { result: recorded });
}
