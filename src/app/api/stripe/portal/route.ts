import { currentUser, getProfile } from "@/lib/account";
import { supabaseConfigured } from "@/lib/supabase/server";
import { siteUrl, stripe, stripeConfigured } from "@/lib/stripe";

/** Opens the Stripe Customer Portal (change card, switch monthly/yearly, cancel, invoices). Returns { url }. */
export async function POST(req: Request) {
  if (!supabaseConfigured() || !stripeConfigured()) {
    return Response.json({ error: "Payments aren't set up yet." }, { status: 503 });
  }
  const user = await currentUser();
  if (!user) return Response.json({ error: "Please log in first.", code: "login_required" }, { status: 401 });
  const profile = await getProfile(user.id, user.email);
  if (!profile?.stripe_customer_id) {
    return Response.json({ error: "No billing account yet. Upgrade first." }, { status: 400 });
  }
  try {
    const s = stripe();
    // Use the portal settings made by scripts/stripe-setup.mjs if they exist, else the dashboard default.
    const configs = await s.billingPortal.configurations.list({ active: true, limit: 20 });
    const ours = configs.data.find((c) => c.metadata?.app === "nursely");
    const session = await s.billingPortal.sessions.create({
      customer: profile.stripe_customer_id,
      return_url: `${siteUrl(req)}/account`,
      ...(ours ? { configuration: ours.id } : {}),
    });
    return Response.json({ url: session.url });
  } catch (err) {
    console.error("portal failed", err);
    return Response.json({ error: "Couldn't open billing. Please try again." }, { status: 500 });
  }
}
