import { currentUser, getProfile } from "@/lib/account";
import { firebaseConfigured } from "@/lib/firebase/admin";
import { ensureStripeCustomer, findLiveSubscription, PRICE_LOOKUP, siteUrl, stripe, stripeConfigured, syncSubscription } from "@/lib/stripe";

/** Starts Stripe Checkout for Future RN Pro. Body: { cycle: "monthly" | "yearly" }. Returns { url }. */
export async function POST(req: Request) {
  if (!firebaseConfigured() || !stripeConfigured()) {
    return Response.json({ error: "Payments aren't set up yet." }, { status: 503 });
  }
  const user = await currentUser();
  if (!user) return Response.json({ error: "Please log in first.", code: "login_required" }, { status: 401 });

  const { cycle } = (await req.json().catch(() => ({}))) as { cycle?: string };
  const lookupKey = cycle === "yearly" ? PRICE_LOOKUP.yearly : PRICE_LOOKUP.monthly;
  const profile = await getProfile(user.uid, user.email);
  if (profile.plan === "pro") {
    return Response.json({ error: "You're already on Future RN Pro. Use Manage billing to change plans.", code: "already_pro" }, { status: 409 });
  }

  try {
    const s = stripe();
    const prices = await s.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
    const price = prices.data[0];
    if (!price) return Response.json({ error: "Pro price not found in Stripe. Run scripts/stripe-setup.mjs." }, { status: 500 });

    const customerId = await ensureStripeCustomer(user.uid, user.email, profile.stripeCustomerId);
    // Already paying but Nursely missed it (a lost webhook): switch Pro on instead of charging twice.
    const live = await findLiveSubscription(customerId);
    if (live) {
      await syncSubscription(live);
      return Response.json({ error: "You're already on Future RN Pro. Refresh the page to see it.", code: "already_pro" }, { status: 409 });
    }
    const base = siteUrl(req);
    const session = await s.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: user.uid,
      line_items: [{ price: price.id, quantity: 1 }],
      subscription_data: { metadata: { user_id: user.uid } },
      metadata: { user_id: user.uid },
      allow_promotion_codes: true,
      // Everyone pays in US dollars, whatever country they are in (no local-currency prices).
      adaptive_pricing: { enabled: false },
      success_url: `${base}/account?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/pricing?checkout=canceled`,
    });
    return Response.json({ url: session.url });
  } catch (err) {
    console.error("checkout failed", err);
    return Response.json({ error: "Couldn't open checkout. Please try again." }, { status: 500 });
  }
}
