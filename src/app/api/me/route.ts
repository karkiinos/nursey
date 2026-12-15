import { COST_CAP_MICROS, currentUser, getProfile, planOf, usageNow } from "@/lib/account";
import { adminAuth, firebaseConfigured } from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

/** Who is signed in and what plan they're on. The browser's only source for "is this student Pro?". */
export async function GET() {
  if (!firebaseConfigured()) return Response.json({ configured: false, signedIn: false });
  const user = await currentUser();
  if (!user) return Response.json({ configured: true, signedIn: false });
  const [p, record] = await Promise.all([getProfile(user.uid, user.email), adminAuth().getUser(user.uid)]);
  const plan = planOf(p);
  const usage = usageNow(p.usage, plan);
  return Response.json({
    configured: true,
    signedIn: true,
    email: user.email ?? "",
    memberSince: record.metadata.creationTime ? new Date(record.metadata.creationTime).toISOString() : null,
    plan,
    unlimited: Boolean(p.unlimited),
    billingCycle: p.billingCycle ?? null,
    status: p.subscriptionStatus ?? null,
    paymentProblem: p.subscriptionStatus === "past_due" || p.subscriptionStatus === "unpaid",
    currentPeriodEnd: p.currentPeriodEnd ? p.currentPeriodEnd.toDate().toISOString() : null,
    cancelAtPeriodEnd: p.cancelAtPeriodEnd ?? false,
    hasBilling: Boolean(p.stripeCustomerId),
    usage: {
      period: usage.period,
      lectures: usage.lectures,
      tutorMessages: usage.tutorMessages,
      generations: usage.generations,
      // Share of the AI allowance used, 0-100. Dollar amounts are never sent to the browser.
      allowancePercent: Math.min(100, Math.round((usage.costMicros / COST_CAP_MICROS[plan]) * 100)),
    },
  });
}
