import type Stripe from "stripe";
import { stripe, syncSubscription } from "@/lib/stripe";

export const dynamic = "force-dynamic";

/**
 * Stripe tells us about subscription changes here. Every event's signature is checked with
 * STRIPE_WEBHOOK_SECRET, then the subscription is re-read from Stripe (so late or out-of-order
 * events can't leave a stale plan) and copied onto the profile.
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) {
    return Response.json({ error: "Webhook not configured" }, { status: 500 });
  }
  const signature = req.headers.get("stripe-signature");
  if (!signature) return Response.json({ error: "Missing signature" }, { status: 400 });

  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(body, signature, secret);
  } catch (err) {
    console.warn("Stripe webhook signature check failed", err);
    return Response.json({ error: "Bad signature" }, { status: 400 });
  }

  try {
    const subId = subscriptionIdOf(event);
    if (subId) await syncSubscription(await stripe().subscriptions.retrieve(subId));
    return Response.json({ received: true });
  } catch (err) {
    console.error(`Stripe webhook ${event.type} failed`, err);
    // 500 makes Stripe retry later.
    return Response.json({ error: "Handler failed" }, { status: 500 });
  }
}

function idOf(x: string | { id: string } | null | undefined) {
  return !x ? null : typeof x === "string" ? x : x.id;
}

function subscriptionIdOf(event: Stripe.Event): string | null {
  switch (event.type) {
    case "checkout.session.completed":
      return idOf(event.data.object.subscription);
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
      return event.data.object.id;
    case "invoice.payment_failed":
    case "invoice.paid":
      return idOf(event.data.object.parent?.subscription_details?.subscription);
    default:
      return null;
  }
}
