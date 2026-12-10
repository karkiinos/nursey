import "server-only";
import { supabaseAdmin, supabaseConfigured, supabaseServer } from "./supabase/server";

export type Plan = "free" | "pro";

export interface ProfileRow {
  id: string;
  email: string | null;
  plan: Plan;
  billing_cycle: "monthly" | "yearly" | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  subscription_status: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  usage_period: string;
  lectures_used: number;
  tutor_messages_used: number;
  generations_used: number;
}

/**
 * Monthly server-side caps, the ones that cost money (Claude calls).
 * Keep in step with PRICING in src/lib/plans.ts.
 * "generation" = every other AI call: study guides, quiz batches, flashcards, photo add-ons.
 */
export const SERVER_LIMITS: Record<Plan, Record<QuotaKind, number>> = {
  free: { lecture: 1, tutor: 5, generation: 30 },
  pro: { lecture: 35, tutor: 300, generation: 1000 },
};

export type QuotaKind = "lecture" | "tutor" | "generation";

/** The signed-in Supabase user, or null. */
export async function currentUser() {
  if (!supabaseConfigured()) return null;
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

export async function getProfile(userId: string, email?: string | null): Promise<ProfileRow | null> {
  const admin = supabaseAdmin();
  const { data } = await admin.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (data) return data as ProfileRow;
  // Trigger missed it (e.g. account made before schema.sql ran): create the row now.
  const { data: created } = await admin
    .from("profiles")
    .upsert({ id: userId, email: email ?? null })
    .select("*")
    .single();
  return (created as ProfileRow) ?? null;
}

/** Pro only while Stripe says the subscription is in good standing (past_due = Stripe is still retrying). */
export function isProStatus(status: string | null | undefined) {
  return status === "active" || status === "trialing" || status === "past_due";
}

const QUOTA_MESSAGES: Record<QuotaKind, Record<Plan, string>> = {
  lecture: {
    free: "Your free plan includes 1 lecture. Upgrade to Future RN Pro to upload every lecture this semester.",
    pro: "You've reached this month's fair-use cap of 35 lectures. It resets on the 1st.",
  },
  tutor: {
    free: "You've used all 5 free tutor questions this month. Upgrade to Pro for 300 a month.",
    pro: "You've used all 300 tutor questions this month. They reset on the 1st.",
  },
  generation: {
    free: "You've reached the free plan's AI limit for this month. Upgrade to Pro to keep generating.",
    pro: "You've reached this month's fair-use AI limit. It resets on the 1st.",
  },
};

/**
 * Call at the top of every AI route. Returns a Response to send back (not signed in / over quota)
 * or null to carry on. When Supabase isn't configured (local dev without keys) everything is allowed.
 */
export async function guardAI(kind: QuotaKind): Promise<Response | null> {
  if (!supabaseConfigured()) return null;
  const user = await currentUser();
  if (!user) {
    return Response.json({ error: "Please log in to use Nursely's AI features.", code: "login_required" }, { status: 401 });
  }
  const profile = await getProfile(user.id, user.email);
  const plan: Plan = profile?.plan === "pro" ? "pro" : "free";
  const { data: ok, error } = await supabaseAdmin().rpc("use_quota", {
    p_user: user.id,
    p_kind: kind,
    p_limit: SERVER_LIMITS[plan][kind],
  });
  if (error) {
    console.error("use_quota failed", error);
    return Response.json({ error: "Couldn't check your plan right now. Please try again." }, { status: 503 });
  }
  if (!ok) {
    return Response.json({ error: QUOTA_MESSAGES[kind][plan], code: "quota", kind }, { status: 402 });
  }
  return null;
}

/** Undo one guardAI() use after the AI call failed, so a failed upload doesn't eat the free lecture. */
export async function refundAI(kind: QuotaKind) {
  if (!supabaseConfigured()) return;
  const user = await currentUser();
  if (!user) return;
  await supabaseAdmin().rpc("refund_quota", { p_user: user.id, p_kind: kind });
}
