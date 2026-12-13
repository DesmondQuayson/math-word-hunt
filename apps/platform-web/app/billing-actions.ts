"use server";

import { redirect } from "next/navigation";

import { rememberAdClickForAccount } from "@/lib/analytics/ad-attribution";
import { rememberCampaignForAccount } from "@/lib/analytics/campaign-attribution";
import { resolveTeacherContext } from "@/lib/auth/teacher-context";
import { authorizeOwnedCapability } from "@/lib/capabilities/server";
import { parseCheckoutIntent } from "@/lib/billing/contracts";
import { tryGetBillingConfiguration } from "@/lib/billing/config";
import { createBillingProvider } from "@/lib/billing/provider-factory";
import { createBillingRepository, createHostedCheckout, createHostedPortal } from "@/lib/billing/service";
import { isProductionPublicMode } from "@/lib/environment/production-public";
import { isProductionPlatformMode } from "@/lib/environment/production-platform";
import { resolveConsumerContext } from "@/lib/auth/consumer-context";
import { parseCommercialConsentForm } from "@/lib/commercial/policy";
import { tryGetConsumerBillingConfiguration } from "@/lib/billing/consumer-config";
import { createConsumerBillingProvider } from "@/lib/billing/consumer-provider-factory";
import {
  createConsumerBillingRepository,
  createConsumerPortal,
  createConsumerSetupCheckout
} from "@/lib/billing/consumer-service";
import { isCheckoutOperational } from "@/lib/operations/server";
import { safeAccessIntentDestination } from "@/lib/auth/access-intent";

async function startConsumerCheckout(formData: FormData) {
  const returnDestination = safeAccessIntentDestination(String(formData.get("returnDestination") ?? ""), "/subscription");
  if (!await isCheckoutOperational()) redirect(`/subscription?billing=unavailable&next=${returnDestination}`);
  const config = tryGetConsumerBillingConfiguration();
  if (!config) redirect(`/subscription?billing=unavailable&next=${returnDestination}`);
  try {
    const context = await resolveConsumerContext();
    if (context.status === "anonymous" || context.status === "unconfigured") {
      redirect(`/access?next=${returnDestination}`);
    }
    const consent = parseCommercialConsentForm(formData);
    if (!consent) redirect(`/subscription?consent=required&next=${returnDestination}`);
    const repository = createConsumerBillingRepository(config);
    if (!repository) throw new Error("unavailable");
    // An account made before it had an ad click (or before clicks were kept)
    // that now starts Checkout from one. Kept when the account asks for
    // Checkout, whatever the provider then answers. Never throws; the first
    // click wins.
    await rememberAdClickForAccount(context.userId, "checkout");
    await rememberCampaignForAccount(context.userId, "checkout");
    const result = await createConsumerSetupCheckout({
      context,
      config,
      provider: createConsumerBillingProvider(config),
      repository,
      consent,
      returnDestination
    });
    redirect(result.url);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    redirect(`/subscription?billing=unavailable&next=${returnDestination}`);
  }
}

export async function startCheckoutAction(formData: FormData) {
  if (isProductionPublicMode()) redirect("/not-launched");
  if (isProductionPlatformMode()) return startConsumerCheckout(formData);
  if (!await isCheckoutOperational()) redirect("/pricing?billing=unavailable");
  const config = tryGetBillingConfiguration();
  if (!config?.enabled) redirect("/pricing?billing=unavailable");
  try {
    const intent = parseCheckoutIntent({ planKey: formData.get("planKey"), returnDestination: formData.get("returnDestination") });
    const context = await resolveTeacherContext();
    if (context.status === "anonymous" || context.status === "unconfigured") redirect(`/sign-in?next=${encodeURIComponent(intent.returnDestination)}`);
    const authorization = await authorizeOwnedCapability("billing.checkout");
    if (!authorization.decision.allowed) throw new Error("capability-denied");
    const repository = createBillingRepository();
    if (!repository) throw new Error("unavailable");
    const result = await createHostedCheckout({ context, config, provider: createBillingProvider(config), repository, ...intent });
    redirect(result.url);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    redirect("/pricing?billing=unavailable");
  }
}

export async function openBillingPortalAction() {
  if (isProductionPublicMode()) redirect("/not-launched");
  if (isProductionPlatformMode()) {
    const config = tryGetConsumerBillingConfiguration();
    if (!config) redirect("/subscription?billing=unavailable");
    try {
      const context = await resolveConsumerContext();
      const repository = createConsumerBillingRepository(config);
      if (!repository) throw new Error("unavailable");
      const result = await createConsumerPortal({
        context,
        config,
        provider: createConsumerBillingProvider(config),
        repository
      });
      redirect(result.url);
    } catch (error) {
      if (error && typeof error === "object" && "digest" in error) throw error;
      redirect("/subscription?billing=unavailable");
    }
  }
  const config = tryGetBillingConfiguration();
  if (!config?.enabled) redirect("/account?billing=unavailable");
  try {
    const authorization = await authorizeOwnedCapability("billing.portal");
    if (!authorization.decision.allowed) throw new Error("capability-denied");
    const context = await resolveTeacherContext();
    const repository = createBillingRepository();
    if (!repository) throw new Error("unavailable");
    const result = await createHostedPortal({ context, config, provider: createBillingProvider(config), repository });
    redirect(result.url);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    redirect("/account?billing=unavailable");
  }
}
