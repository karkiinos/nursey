import { currentUser, getProfile } from "@/lib/account";
import { supabaseAdmin, supabaseConfigured } from "@/lib/supabase/server";
import { PRICE_LOOKUP, siteUrl, stripe, stripeConfigured } from "@/lib/stripe";

/** Starts Stripe Checkout for Future RN Pro. Body: { cycle: "monthly" | "yearly" }. Returns { url }. */
export async function POST(req: Request) {
  if (!supabaseConfigured() || !stripeConfigured()) {
    return Response.json({ error: "Payments aren't set up yet." }, { status: 503 });
  }
  const user = await currentUser();
  if (!user) return Response.json({ error: "Please log in first.", code: "login_required" }, { status: 401 });

  const { cycle } = (await req.json().catch(() => ({}))) as { cycle?: string };
  const lookupKey = cycle === "monthly" ? PRICE_LOOKUP.monthly : PRICE_LOOKUP.yearly;
  const profile = await getProfile(user.id, user.email);
  if (profile?.plan === "pro") {
    return Response.json({ error: "You're already on Future RN Pro. Use Manage billing to change plans.", code: "already_pro" }, { status: 409 });
  }

  try {
    const s = stripe();
    const prices = await s.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
    const price = prices.data[0];
    if (!price) return Response.json({ error: "Pro price not found in Stripe. Run scripts/stripe-setup.mjs." }, { status: 500 });

    let customerId = profile?.stripe_customer_id ?? null;
    if (!customerId) {
      const customer = await s.customers.create({ email: user.email, metadata: { user_id: user.id } });
      customerId = customer.id;
      await supabaseAdmin().from("profiles").update({ stripe_customer_id: customerId }).eq("id", user.id);
    }

    const base = siteUrl(req);
    const session = await s.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: user.id,
      line_items: [{ price: price.id, quantity: 1 }],
      subscription_data: { metadata: { user_id: user.id } },
      metadata: { user_id: user.id },
      allow_promotion_codes: true,
      success_url: `${base}/account?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/pricing?checkout=canceled`,
    });
    return Response.json({ url: session.url });
  } catch (err) {
    console.error("checkout failed", err);
    return Response.json({ error: "Couldn't open checkout. Please try again." }, { status: 500 });
  }
}
