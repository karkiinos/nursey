import { currentUser } from "@/lib/account";
import { stripe, stripeConfigured, syncSubscription } from "@/lib/stripe";

/**
 * Called by the account page right after Checkout sends the student back, so Pro shows at once
 * even if the webhook is a few seconds behind. Only trusts what Stripe itself says about the session.
 */
export async function POST(req: Request) {
  if (!stripeConfigured()) return Response.json({ ok: false }, { status: 503 });
  const user = await currentUser();
  if (!user) return Response.json({ ok: false }, { status: 401 });
  const { sessionId } = (await req.json().catch(() => ({}))) as { sessionId?: string };
  if (!sessionId || !sessionId.startsWith("cs_")) return Response.json({ ok: false }, { status: 400 });
  try {
    const session = await stripe().checkout.sessions.retrieve(sessionId);
    if (session.client_reference_id !== user.uid) return Response.json({ ok: false }, { status: 403 });
    if (session.subscription) {
      const subId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
      await syncSubscription(await stripe().subscriptions.retrieve(subId));
    }
    return Response.json({ ok: true });
  } catch (err) {
    console.error("sync failed", err);
    return Response.json({ ok: false }, { status: 500 });
  }
}
