import "server-only";
import Stripe from "stripe";
import { isProStatus } from "./account";
import { supabaseAdmin } from "./supabase/server";

export function stripeConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

let stripeClient: Stripe | null = null;
export function stripe() {
  if (!stripeClient) stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY!);
  return stripeClient;
}

/** Prices are found by lookup key, so no price IDs need to live in .env. Made by scripts/stripe-setup.mjs. */
export const PRICE_LOOKUP = { monthly: "nursely_pro_monthly", yearly: "nursely_pro_yearly" } as const;

export function siteUrl(req: Request) {
  return process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin;
}

/** Copies a Stripe subscription onto the student's profile row. The single place plan changes happen. */
export async function syncSubscription(sub: Stripe.Subscription) {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const item = sub.items.data[0];
  const interval = item?.price.recurring?.interval;
  const pro = isProStatus(sub.status);
  const patch = {
    plan: pro ? "pro" : "free",
    billing_cycle: interval === "year" ? "yearly" : interval === "month" ? "monthly" : null,
    stripe_customer_id: customerId,
    stripe_subscription_id: sub.id,
    subscription_status: sub.status,
    current_period_end: item?.current_period_end ? new Date(item.current_period_end * 1000).toISOString() : null,
    cancel_at_period_end: Boolean(sub.cancel_at_period_end || sub.cancel_at),
    updated_at: new Date().toISOString(),
  };

  const admin = supabaseAdmin();
  const userId = sub.metadata?.user_id;
  let query = admin.from("profiles").update(patch);
  query = userId ? query.eq("id", userId) : query.eq("stripe_customer_id", customerId);
  // An old, ended subscription must never downgrade a student who has since subscribed again.
  if (!pro) query = query.or(`stripe_subscription_id.is.null,stripe_subscription_id.eq.${sub.id}`);
  const { data, error } = await query.select("id");
  if (error) throw new Error(`Profile update failed: ${error.message}`);
  if (!data?.length) console.warn(`Stripe subscription ${sub.id}: no matching Nursely profile`);
}
