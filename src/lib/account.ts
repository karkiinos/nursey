import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminAuth, adminDb, firebaseConfigured, SESSION_COOKIE } from "./firebase/admin";

export type Plan = "free" | "pro";
export type QuotaKind = "lecture" | "tutor" | "generation";

/**
 * One Firestore document per student: users/{uid}. Only the server writes it (Admin SDK);
 * firestore.rules lets a student read their own and nothing else.
 * Stripe customers are also indexed as stripeCustomers/{customerId} -> { uid }, so a webhook
 * can always find its student, and one Stripe customer can only ever belong to one student.
 */
export interface Profile {
  email: string | null;
  plan: Plan;
  billingCycle: "monthly" | "yearly" | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  /** Stripe status: active, trialing, past_due, canceled, unpaid, ... */
  subscriptionStatus: string | null;
  currentPeriodEnd: Timestamp | null;
  cancelAtPeriodEnd: boolean;
  /** AI usage. Pro resets each calendar month (UTC); Free never resets (see usageNow). costMicros = real Claude spend in millionths of a dollar. */
  usage: { period: string; lectures: number; tutorMessages: number; generations: number; costMicros?: number };
  /** AI requests in the current 15-minute window (see BURST_MAX). */
  burst?: { start: number; count: number };
  /** Set by the owner's testing code (api/access-code): Pro features with no usage limits or spending cap. */
  unlimited?: boolean;
  /** Wrong testing codes entered. */
  codeTries?: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/**
 * The hard ceiling (per month on Pro, for the life of the account on Free) on what one student's AI use can cost, in real dollars (micros = $ / 1,000,000).
 * Every Claude call's exact cost is added up (src/lib/aiCost.ts); once a student reaches their cap,
 * the AI pauses for them (Pro: until the 1st; Free: until they upgrade). This is what keeps Nursely's costs fixed, whatever the usage.
 * Pro: $3.50 against a $12.99/mo or $99/yr price. Free: 15 cents, once.
 */
export const COST_CAP_MICROS: Record<Plan, number> = {
  free: 150_000,
  pro: 3_500_000,
};

/**
 * Count limits. On Free these set the one-time offer (1 lecture, 5 tutor questions, ever).
 * On Pro they are only a runaway backstop: the dollar cap above is what normally applies.
 * Keep in step with PRICING in src/lib/plans.ts.
 * "generation" = every other AI call: study guides, quiz batches, flashcards, photo add-ons, and each extra part of a big upload
 * (a 100 MB file can be about 50 parts, so keep these well above that).
 */
export const SERVER_LIMITS: Record<Plan, Record<QuotaKind, number>> = {
  free: { lecture: 1, tutor: 5, generation: 100 },
  pro: { lecture: 300, tutor: 2000, generation: 3000 },
};

/**
 * At most this many AI requests per student per 15 minutes. Counted on the student's own account, because
 * Vercel runs many servers (memory isn't shared) and a whole class can share one school Wi-Fi address.
 */
const BURST_MAX = 80;
const BURST_WINDOW_MS = 15 * 60 * 1000;

const USAGE_FIELD: Record<QuotaKind, "lectures" | "tutorMessages" | "generations"> = {
  lecture: "lectures",
  tutor: "tutorMessages",
  generation: "generations",
};

export const usersCol = () => adminDb().collection("users");
export const userDoc = (uid: string) => usersCol().doc(uid);
export const customerDoc = (customerId: string) => adminDb().collection("stripeCustomers").doc(customerId);

function currentPeriod() {
  return new Date().toISOString().slice(0, 7); // "YYYY-MM" in UTC
}

/**
 * The usage that counts right now. Pro starts fresh each month. Free is one and done:
 * the free lecture and allowance are for the life of the account and never come back.
 */
export function usageNow(usage: Profile["usage"] | undefined, plan: Plan): Profile["usage"] & { costMicros: number } {
  const period = currentPeriod();
  if (!usage || (plan === "pro" && usage.period !== period)) {
    return { period, lectures: 0, tutorMessages: 0, generations: 0, costMicros: 0 };
  }
  return { ...usage, period, costMicros: usage.costMicros ?? 0 };
}

export const planOf = (p: Profile): Plan => (p.plan === "pro" || p.unlimited ? "pro" : "free");

function newProfile(email: string | null): Profile {
  const now = Timestamp.now();
  return {
    email,
    plan: "free",
    billingCycle: null,
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    subscriptionStatus: null,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    usage: { period: currentPeriod(), lectures: 0, tutorMessages: 0, generations: 0, costMicros: 0 },
    createdAt: now,
    updatedAt: now,
  };
}

export interface SessionUser {
  uid: string;
  email: string | null;
}

/** The signed-in student (from Nursely's login cookie), or null. Checked once per request. */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  if (!firebaseConfigured()) return null;
  const cookie = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!cookie) return null;
  try {
    // true = also refuse logins that were revoked (password changed, account disabled or deleted).
    const decoded = await adminAuth().verifySessionCookie(cookie, true);
    return { uid: decoded.uid, email: decoded.email ?? null };
  } catch {
    return null;
  }
});

/** The student's account row; made on first use (there are no database triggers on the free plan). */
export async function getProfile(uid: string, email?: string | null): Promise<Profile> {
  const ref = userDoc(uid);
  return adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) {
      const p = snap.data() as Profile;
      if (email && p.email !== email) tx.update(ref, { email, updatedAt: FieldValue.serverTimestamp() });
      return p;
    }
    const fresh = newProfile(email ?? null);
    tx.create(ref, fresh);
    return fresh;
  });
}

/** Pro only while Stripe says the subscription is in good standing (past_due = Stripe is still retrying). */
export function isProStatus(status: string | null | undefined) {
  return status === "active" || status === "trialing" || status === "past_due";
}

const QUOTA_MESSAGES: Record<QuotaKind, Record<Plan, string>> = {
  lecture: {
    free: "Your free plan includes 1 lecture. Upgrade to Future RN Pro to upload every lecture this semester.",
    pro: "You've reached this month's fair-use limit for uploads. It resets on the 1st.",
  },
  tutor: {
    free: "You've used all 5 free tutor questions. Upgrade to Pro to keep asking.",
    pro: "You've reached this month's fair-use limit for tutor questions. It resets on the 1st.",
  },
  generation: {
    free: "You've used up the free plan's AI. Upgrade to Pro to keep generating.",
    pro: "You've reached this month's fair-use AI limit. It resets on the 1st.",
  },
};

const COST_CAP_MESSAGES: Record<Plan, string> = {
  free: "You've used up your free AI allowance. Upgrade to Future RN Pro to keep studying with AI. Everything you already made still works.",
  pro: "You've used this month's AI allowance. It resets on the 1st. Your lectures, guides, quizzes and flashcards all still work.",
};

/**
 * Uses one unit of a quota inside a transaction, so two requests at once can't both slip past the cap.
 * Also refuses once the real AI spend has reached the plan's dollar cap.
 */
async function spendQuota(
  uid: string,
  email: string | null,
  kind: QuotaKind,
): Promise<{ ok: boolean; plan: Plan; reason?: "count" | "cost" | "burst" }> {
  const ref = userDoc(uid);
  return adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const p = snap.exists ? (snap.data() as Profile) : newProfile(email);
    const plan = planOf(p);
    const usage = usageNow(p.usage, plan);
    const field = USAGE_FIELD[kind];
    if (!p.unlimited && usage.costMicros >= COST_CAP_MICROS[plan]) return { ok: false, plan, reason: "cost" };
    if (!p.unlimited && usage[field] >= SERVER_LIMITS[plan][kind]) return { ok: false, plan, reason: "count" };
    const now = Date.now();
    const burst = p.burst && now - p.burst.start < BURST_WINDOW_MS ? { ...p.burst } : { start: now, count: 0 };
    if (!p.unlimited && burst.count >= BURST_MAX) return { ok: false, plan, reason: "burst" };
    burst.count += 1;
    usage[field] += 1;
    if (snap.exists) tx.update(ref, { usage, burst, updatedAt: FieldValue.serverTimestamp() });
    else tx.create(ref, { ...p, usage, burst });
    return { ok: true, plan };
  });
}

/**
 * Call at the top of every AI route. Returns a Response to send back (not signed in / over quota)
 * or null to carry on. When Firebase isn't configured (local dev without keys) everything is allowed.
 */
export async function guardAI(kind: QuotaKind): Promise<Response | null> {
  if (!firebaseConfigured()) return null;
  const user = await currentUser();
  if (!user) {
    return Response.json({ error: "Please log in to use Nursely's AI features.", code: "login_required" }, { status: 401 });
  }
  try {
    const { ok, plan, reason } = await spendQuota(user.uid, user.email, kind);
    if (!ok && reason === "burst") {
      return Response.json(
        { error: "Too many requests in a short time. Take a quick breather and try again in a few minutes." },
        { status: 429 },
      );
    }
    if (!ok) {
      const error = reason === "cost" ? COST_CAP_MESSAGES[plan] : QUOTA_MESSAGES[kind][plan];
      return Response.json({ error, code: "quota", kind }, { status: 402 });
    }
    return null;
  } catch (err) {
    console.error("quota check failed", err);
    return Response.json({ error: "Couldn't check your plan right now. Please try again." }, { status: 503 });
  }
}

/** Undo one guardAI() use after the AI call failed, so a failed upload doesn't eat the free lecture. */
export async function refundAI(kind: QuotaKind) {
  if (!firebaseConfigured()) return;
  const user = await currentUser();
  if (!user) return;
  const ref = userDoc(user.uid);
  await adminDb()
    .runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return;
      const p = snap.data() as Profile;
      const usage = usageNow(p.usage, planOf(p));
      const field = USAGE_FIELD[kind];
      if (usage[field] <= 0) return; // never below zero (a new Pro month has nothing to refund)
      usage[field] -= 1;
      tx.update(ref, { usage, updatedAt: FieldValue.serverTimestamp() });
    })
    .catch((err) => console.error("refund failed", err));
}

/**
 * Adds one Claude call's real cost to the student's running total. Called after every AI call
 * (see meter() in src/lib/ai.ts). Never throws: a failed write must not break the student's request.
 */
export async function recordAICost(uid: string, micros: number) {
  if (!firebaseConfigured() || micros <= 0) return;
  const ref = userDoc(uid);
  await adminDb()
    .runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return;
      const p = snap.data() as Profile;
      const usage = usageNow(p.usage, planOf(p));
      usage.costMicros += micros;
      tx.update(ref, { usage });
    })
    .catch((err) => console.error("recording AI cost failed", err));
}
