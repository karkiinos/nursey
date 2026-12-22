import { currentUser, getProfile, planOf, userDoc, type Profile } from "@/lib/account";
import { dayIn } from "@/lib/bear";
import { adminDb, firebaseConfigured } from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

/** A page reports about once a minute, so one report can never add more than this. */
const MAX_REPORT = 90;

/**
 * Adds practice seconds to a Free student's day and returns the day's total, so the free minutes are shared by
 * all their devices. { seconds: 0 } just asks. Anatomy practice costs nothing to run, so the count is allowed
 * to come from the browser. Pro is never counted.
 */
export async function POST(req: Request) {
  if (!firebaseConfigured()) return Response.json({ seconds: null });
  const user = await currentUser();
  if (!user) return Response.json({ seconds: null });
  const body = (await req.json().catch(() => null)) as { seconds?: unknown; timeZone?: unknown } | null;
  const add = typeof body?.seconds === "number" && body.seconds > 0 ? Math.min(MAX_REPORT, Math.round(body.seconds)) : 0;
  const today = dayIn(typeof body?.timeZone === "string" ? body.timeZone : "UTC");
  const profile = await getProfile(user.uid, user.email);
  if (planOf(profile) === "pro") return Response.json({ seconds: 0 });
  const usedIn = (p: Profile) => (p.visual && p.visual.day >= today ? p.visual : { day: today, seconds: 0 });
  if (!add) return Response.json(usedIn(profile));
  const visual = await adminDb().runTransaction(async (tx) => {
    const ref = userDoc(user.uid);
    const used = usedIn((await tx.get(ref)).data() as Profile);
    const next = { day: used.day, seconds: used.seconds + add };
    tx.update(ref, { visual: next });
    return next;
  });
  return Response.json(visual);
}
