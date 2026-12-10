import { currentUser, getProfile } from "@/lib/account";
import { supabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Who is signed in and what plan they're on. The browser's only source for "is this student Pro?". */
export async function GET() {
  if (!supabaseConfigured()) return Response.json({ configured: false, signedIn: false });
  const user = await currentUser();
  if (!user) return Response.json({ configured: true, signedIn: false });
  const p = await getProfile(user.id, user.email);
  return Response.json({
    configured: true,
    signedIn: true,
    email: user.email ?? "",
    memberSince: user.created_at,
    plan: p?.plan === "pro" ? "pro" : "free",
    billingCycle: p?.billing_cycle ?? null,
    status: p?.subscription_status ?? null,
    paymentProblem: p?.subscription_status === "past_due" || p?.subscription_status === "unpaid",
    currentPeriodEnd: p?.current_period_end ?? null,
    cancelAtPeriodEnd: p?.cancel_at_period_end ?? false,
    hasBilling: Boolean(p?.stripe_customer_id),
    usage: p
      ? { period: p.usage_period, lectures: p.lectures_used, tutorMessages: p.tutor_messages_used, generations: p.generations_used }
      : null,
  });
}
