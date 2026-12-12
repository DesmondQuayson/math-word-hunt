import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";

import Stripe from "stripe";
import { expect, test } from "vitest";

import { STRIPE_API_VERSION } from "./config";
import { parseConsumerBillingConfiguration } from "./consumer-config";
import type { ConsumerSetupSession } from "./consumer-models";
import type { SupabaseConsumerBillingRepository } from "./consumer-repository";
import { activateConsumerSetupCheckout } from "./consumer-service";
import { ConsumerStripeBillingProvider } from "./consumer-stripe-provider";

/**
 * B1 proof against the real Stripe API, test mode only.
 *
 * Runs the real activateConsumerSetupCheckout and the real Stripe provider
 * (subscriptions.list, subscriptions.create with its idempotency key) for
 * activations started at the same moment, then checks what Stripe holds. The
 * local database is replaced by an in-memory stand-in that never records the
 * subscription, which is the worst case: every activation must find it at
 * Stripe. Skipped unless MVH_B1_SANDBOX=true and the key is a test key.
 * Everything created is cancelled and deleted at the end.
 */

const enabled = process.env.MVH_B1_SANDBOX === "true";
const secretKey = process.env.STRIPE_SECRET_KEY ?? "";
const evidencePath = process.env.MVH_B1_EVIDENCE_PATH ?? "";

const redact = (id: string | null | undefined) => (id ? `${id.slice(0, 8)}…` : null);

test.skipIf(!enabled)("simultaneous setup activations start exactly one Stripe subscription", { timeout: 180_000 }, async () => {
  if (!secretKey.startsWith("sk_test_")) throw new Error("refusing: not a Stripe test-mode key");
  const stripe = new Stripe(secretKey, { apiVersion: STRIPE_API_VERSION });
  const provider = new ConsumerStripeBillingProvider(stripe, "test");
  const evidence: Record<string, unknown> = { startedAt: new Date().toISOString(), apiVersion: STRIPE_API_VERSION, scenarios: [] };
  const created: { customers: string[] } = { customers: [] };

  // The MathNexa $5.99 monthly test price already in the sandbox; nothing is created for it.
  const prices = await stripe.prices.list({ active: true, type: "recurring", currency: "usd", limit: 100, expand: ["data.product"] });
  const price = prices.data.find((candidate) => candidate.unit_amount === 599 && candidate.recurring?.interval === "month" &&
    candidate.recurring.interval_count === 1 && candidate.recurring.usage_type === "licensed" &&
    typeof candidate.product === "object" && !("deleted" in candidate.product && candidate.product.deleted) &&
    /mathnexa/i.test((candidate.product as Stripe.Product).name));
  if (!price) throw new Error("no MathNexa $5.99 monthly test price in the sandbox");
  const productId = typeof price.product === "string" ? price.product : price.product.id;
  evidence.price = redact(price.id);

  const config = parseConsumerBillingConfiguration({
    MVH_APP_ENVIRONMENT: "production-platform", MVH_ALLOW_LOCAL_PRODUCTION_REHEARSAL: "true", MVH_STRIPE_MODE: "test",
    BILLING_ENABLED: "true", BILLING_PROVIDER: "fixture", STRIPE_MODE: "test", STRIPE_API_VERSION,
    STRIPE_PUBLISHABLE_KEY: "pk_test_fixture12345", STRIPE_SECRET_KEY: "sk_test_fixture12345", STRIPE_WEBHOOK_SECRET: "whsec_fixture12345",
    STRIPE_PRODUCT_MATHNEXA: productId, STRIPE_PRICE_MATHNEXA_MONTHLY: price.id, STRIPE_PORTAL_CONFIGURATION_ID: "bpc_fixture123",
    BILLING_APP_BASE_URL: "http://127.0.0.1:3000", BILLING_CHECKOUT_ENABLED: "true", BILLING_PORTAL_ENABLED: "true",
    BILLING_WEBHOOK_ENABLED: "true", BILLING_EMERGENCY_DEFAULT_DENY: "false", BILLING_RENEWAL_GRACE_DAYS: "7",
    BILLING_REFUND_REVIEW_DAYS: "7", BILLING_AUTOMATIC_REFUNDS: "false"
  });

  async function customerWithCards(cards: number) {
    const userId = randomUUID();
    const customer = await stripe.customers.create({
      description: "MathNexa B1 concurrency sandbox proof (temporary)",
      metadata: { mathnexa_account_id: userId, mathnexa_sandbox: "b1-concurrency" }
    });
    created.customers.push(customer.id);
    const methods: string[] = [];
    for (let index = 0; index < cards; index += 1) {
      methods.push((await stripe.paymentMethods.attach("pm_card_visa", { customer: customer.id })).id);
    }
    // The used-trial account: no introductory trial, so creation charges at once
    // ("allow_incomplete"). This is the path no database claim serialized.
    const repository = {
      getMappingByCustomer: async () => ({ id: randomUUID(), ownerUserId: userId, stripeCustomerId: customer.id, environment: "test" }),
      getAccount: async () => ({ user_id: userId, account_status: "active", trial_redeemed_at: "2026-01-01T00:00:00.000Z", trial_redemption_checkout_hash: null }),
      getCurrentSubscriptions: async () => [],
      hasCurrentCommercialAcceptance: async () => true,
      claimTrial: async () => { throw new Error("no trial on this path"); }
    } as unknown as SupabaseConsumerBillingRepository;
    const session = (suffix: string, paymentMethodId: string): ConsumerSetupSession => ({
      id: `cs_test_b1${suffix}${randomUUID().replace(/-/g, "").slice(0, 12)}`, customerId: customer.id, ownerUserId: userId,
      status: "complete", livemode: false, url: null, setupIntentId: null, paymentMethodId
    });
    const activate = (setup: ConsumerSetupSession) =>
      activateConsumerSetupCheckout({ session: setup, eventCreatedAt: new Date().toISOString(), config, provider, repository });
    const current = async () => (await stripe.subscriptions.list({ customer: customer.id, status: "all", limit: 100 })).data
      .filter((item) => item.status !== "canceled" && item.status !== "incomplete_expired");
    return { customer, methods, session, activate, current };
  }

  const outcome = (results: PromiseSettledResult<{ id: string }>[]) =>
    results.map((result) => result.status === "fulfilled" ? `created-or-reused ${redact(result.value.id)}` : `refused (${(result.reason as Error).name})`);

  const checks: Array<[string, boolean]> = [];
  try {
  // 1. Two different setup sessions (two cards) completing at the same moment.
  const two = await customerWithCards(2);
  const sessionA = two.session("a", two.methods[0]!);
  const sessionB = two.session("b", two.methods[1]!);
  const together = await Promise.allSettled([two.activate(sessionA), two.activate(sessionB)]);
  const afterTogether = await two.current();
  // The refused one is the webhook Stripe redelivers: run it again.
  const loser = together[0]!.status === "rejected" ? sessionA : sessionB;
  const retried = together.some((result) => result.status === "rejected") ? await two.activate(loser) : null;
  // 2. A delayed retry after the first completed, still with no local row.
  await new Promise((resolve) => setTimeout(resolve, 3_000));
  const delayed = await two.activate(sessionA);
  const afterRetries = await two.current();
  (evidence.scenarios as unknown[]).push({
    name: "two setup sessions complete simultaneously, then retries",
    customer: redact(two.customer.id),
    simultaneous: outcome(together),
    nonTerminalAfterSimultaneous: afterTogether.length,
    refusedSessionRetry: retried ? redact(retried.id) : "not needed",
    delayedRetryReused: redact(delayed.id),
    nonTerminalAtEnd: afterRetries.length,
    subscriptionStatus: afterRetries[0]?.status ?? null
  });
  checks.push(["one non-terminal subscription after simultaneous sessions", afterTogether.length === 1]);
  checks.push(["the refused session's retry reuses it", !retried || retried.id === afterTogether[0]?.id]);
  checks.push(["a delayed retry with no local row reuses it", delayed.id === afterTogether[0]?.id]);
  checks.push(["still one after the retries", afterRetries.length === 1]);

  // 3. The same request twice at the same moment (one session, one card).
  const one = await customerWithCards(1);
  const sessionC = one.session("c", one.methods[0]!);
  const duplicate = await Promise.allSettled([one.activate(sessionC), one.activate(sessionC)]);
  const afterDuplicate = await one.current();
  (evidence.scenarios as unknown[]).push({
    name: "duplicate request for one session, simultaneously",
    customer: redact(one.customer.id),
    simultaneous: outcome(duplicate),
    nonTerminalAfterSimultaneous: afterDuplicate.length,
    subscriptionStatus: afterDuplicate[0]?.status ?? null
  });
  checks.push(["one non-terminal subscription after a simultaneous duplicate", afterDuplicate.length === 1]);
  } catch (error) {
    evidence.error = error instanceof Error ? error.name + ": " + error.message.replace(/(cus|sub|pm|price|prod|in|pi|seti|cs)_[A-Za-z0-9_]+/g, "$1_…") : "unknown";
  } finally {
  // Cleanup: cancel every subscription, delete every customer, then confirm.
  const cleanup: Record<string, unknown> = { subscriptionsCancelled: 0, customersDeleted: 0 };
  for (const customerId of created.customers) {
    for (const item of (await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 })).data) {
      if (item.status !== "canceled" && item.status !== "incomplete_expired") {
        await stripe.subscriptions.cancel(item.id);
        cleanup.subscriptionsCancelled = (cleanup.subscriptionsCancelled as number) + 1;
      }
    }
    await stripe.customers.del(customerId);
    cleanup.customersDeleted = (cleanup.customersDeleted as number) + 1;
  }
  const remaining = await Promise.all(created.customers.map(async (customerId) => {
    const customer = await stripe.customers.retrieve(customerId);
    return "deleted" in customer && customer.deleted ? 0 : 1;
  }));
  cleanup.customersRemaining = remaining.reduce<number>((sum, value) => sum + value, 0);
  evidence.cleanup = cleanup;
  checks.push(["every customer created here is deleted", cleanup.customersRemaining === 0]);
  evidence.checks = Object.fromEntries(checks);
  evidence.passed = !evidence.error && checks.length === 6 && checks.every(([, ok]) => ok);
  evidence.finishedAt = new Date().toISOString();
  if (evidencePath) writeFileSync(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`);
  }
  expect(evidence.error ?? null).toBeNull();
  expect(Object.fromEntries(checks)).toEqual(Object.fromEntries(checks.map(([name]) => [name, true])));
  expect(checks).toHaveLength(6);
});
