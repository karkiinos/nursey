import { COST_CAP_MICROS, currentUser, getProfile } from "@/lib/account";
import { adminAuth, firebaseConfigured } from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

/** Who is signed in and what plan they're on. The browser's only source for "is this student Pro?". */
export async function GET() {
  if (!firebaseConfigured()) return Response.json({ configured: false, signedIn: false });
  const user = await currentUser();
  if (!user) return Response.json({ configured: true, signedIn: false });
  const [p, record] = await Promise.all([getProfile(user.uid, user.email), adminAuth().getUser(user.uid)]);
  return Response.json({
    configured: true,
    signedIn: true,
    email: user.email ?? "",
    memberSince: record.metadata.creationTime ? new Date(record.metadata.creationTime).toISOString() : null,
    plan: p.plan === "pro" ? "pro" : "free",
    billingCycle: p.billingCycle ?? null,
    status: p.subscriptionStatus ?? null,
    paymentProblem: p.subscriptionStatus === "past_due" || p.subscriptionStatus === "unpaid",
    currentPeriodEnd: p.currentPeriodEnd ? p.currentPeriodEnd.toDate().toISOString() : null,
    cancelAtPeriodEnd: p.cancelAtPeriodEnd ?? false,
    hasBilling: Boolean(p.stripeCustomerId),
    usage: {
      period: p.usage.period,
      lectures: p.usage.lectures,
      tutorMessages: p.usage.tutorMessages,
      generations: p.usage.generations,
      // Share of this month's AI allowance used, 0-100. Dollar amounts are never sent to the browser.
      allowancePercent:
        p.usage.period === new Date().toISOString().slice(0, 7)
          ? Math.min(100, Math.round(((p.usage.costMicros ?? 0) / COST_CAP_MICROS[p.plan === "pro" ? "pro" : "free"]) * 100))
          : 0,
    },
  });
}
