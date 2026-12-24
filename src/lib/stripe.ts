import "server-only";
import Stripe from "stripe";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { customerDoc, isProStatus, userDoc, type Profile } from "./account";
import { adminDb } from "./firebase/admin";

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

/**
 * The student's Stripe customer, made once. The idempotency key means two quick clicks on
 * "Upgrade" get the same customer instead of two.
 */
export async function ensureStripeCustomer(uid: string, email: string | null, existing: string | null): Promise<string> {
  if (existing) return existing;
  const customer = await stripe().customers.create(
    { email: email ?? undefined, metadata: { user_id: uid } },
    { idempotencyKey: `nursely-customer-${uid}` },
  );
  const db = adminDb();
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(userDoc(uid));
    const current = (snap.data() as Profile | undefined)?.stripeCustomerId;
    if (current) return;
    tx.set(userDoc(uid), { stripeCustomerId: customer.id, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    tx.set(customerDoc(customer.id), { uid });
  });
  const after = (await userDoc(uid).get()).data() as Profile | undefined;
  return after?.stripeCustomerId ?? customer.id;
}

/** The customer's subscription that is in good standing, if there is one. A failed look-up is logged and never blocks a new checkout. */
export async function findLiveSubscription(customerId: string): Promise<Stripe.Subscription | null> {
  try {
    const { data } = await stripe().subscriptions.list({ customer: customerId, status: "all", limit: 20 });
    return data.find((s) => isProStatus(s.status)) ?? null;
  } catch (err) {
    console.error("looking up existing subscriptions failed", err);
    return null;
  }
}

/** Copies a Stripe subscription onto the student's account. The single place plan changes happen. */
export async function syncSubscription(sub: Stripe.Subscription) {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const item = sub.items.data[0];
  const interval = item?.price.recurring?.interval;
  const pro = isProStatus(sub.status);

  // Which student? The subscription carries their id; otherwise look the customer up.
  let uid = sub.metadata?.user_id || null;
  if (!uid) uid = ((await customerDoc(customerId).get()).data()?.uid as string | undefined) ?? null;
  if (!uid) {
    console.warn(`Stripe subscription ${sub.id}: no matching Nursely account`);
    return;
  }

  await adminDb().runTransaction(async (tx) => {
    const ref = userDoc(uid);
    const snap = await tx.get(ref);
    if (!snap.exists) {
      console.warn(`Stripe subscription ${sub.id}: account ${uid} not found`);
      return;
    }
    const p = snap.data() as Profile;
    // An old, ended subscription must never downgrade a student who has since subscribed again.
    if (!pro && p.stripeSubscriptionId && p.stripeSubscriptionId !== sub.id) return;
    tx.update(ref, {
      plan: pro ? "pro" : "free",
      billingCycle: interval === "year" ? "yearly" : interval === "month" ? "monthly" : null,
      stripeCustomerId: customerId,
      stripeSubscriptionId: sub.id,
      subscriptionStatus: sub.status,
      currentPeriodEnd: item?.current_period_end ? Timestamp.fromMillis(item.current_period_end * 1000) : null,
      cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end || sub.cancel_at),
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.set(customerDoc(customerId), { uid });
  });
}
