import { FieldValue } from "firebase-admin/firestore";
import { currentUser, getProfile, planOf, userDoc, type Profile } from "@/lib/account";
import { buyItem, cleanLook, dayIn, openChest, readBear, unlockAll } from "@/lib/bear";
import { adminDb, firebaseConfigured } from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

const notReady = () => Response.json({ error: "Accounts aren't set up yet." }, { status: 503 });
const loginFirst = () => Response.json({ error: "Please log in first.", code: "login_required" }, { status: 401 });
const proOnly = () => Response.json({ error: "Your study bear is part of Future RN Pro.", code: "pro_only" }, { status: 402 });

/** What the student can wear. The owner's testing code opens the whole closet. */
const closet = (p: Profile) => (p.unlimited ? unlockAll(readBear(p.bear)) : readBear(p.bear));
/** Saved outfit, checked against what they can wear: an owned-only check would drop items the code unlocked. */
const full = (p: Profile) => {
  const bear = closet(p);
  return p.unlimited ? { ...bear, ...cleanLook(p.bear, bear.owned) } : bear;
};

/** The student's bear. Saved on the account, so it's the same on every device. */
export async function GET() {
  if (!firebaseConfigured()) return Response.json({ configured: false });
  const user = await currentUser();
  if (!user) return Response.json({ configured: true, signedIn: false });
  return Response.json({ configured: true, signedIn: true, bear: full(await getProfile(user.uid, user.email)) });
}

/** Save what the bear is wearing. */
export async function PUT(req: Request) {
  if (!firebaseConfigured()) return notReady();
  const user = await currentUser();
  if (!user) return loginFirst();
  const look = await req.json().catch(() => null);
  if (!look) return Response.json({ error: "Nothing to save." }, { status: 400 });
  if (planOf(await getProfile(user.uid, user.email)) !== "pro") return proOnly();
  await adminDb().runTransaction(async (tx) => {
    const ref = userDoc(user.uid);
    const p = (await tx.get(ref)).data() as Profile;
    tx.update(ref, { bear: { ...readBear(p.bear), ...cleanLook(look, closet(p).owned) }, updatedAt: FieldValue.serverTimestamp() });
  });
  return Response.json({ ok: true });
}

/**
 * Open today's chest ({ timeZone }), or buy an item with coins ({ buy: id }). The server picks the prize and keeps
 * the coins, inside a transaction, so a chest can't be opened twice and coins can't be spent twice.
 */
export async function POST(req: Request) {
  if (!firebaseConfigured()) return notReady();
  const user = await currentUser();
  if (!user) return loginFirst();
  const body = (await req.json().catch(() => null)) as { timeZone?: unknown; buy?: unknown } | null;
  const buy = typeof body?.buy === "string" ? body.buy : null;
  const day = dayIn(typeof body?.timeZone === "string" ? body.timeZone : "UTC");
  if (planOf(await getProfile(user.uid, user.email)) !== "pro") return proOnly();
  const result = await adminDb().runTransaction(async (tx) => {
    const ref = userDoc(user.uid);
    const p = (await tx.get(ref)).data() as Profile;
    // What the account really owns: items the testing code lends are never saved as owned.
    const own = readBear(p.bear);
    const bought = buy ? buyItem(own, buy) : null;
    const opened = buy ? null : openChest(own, day);
    const next = bought ?? opened?.bear;
    if (next) {
      const { wear, fur, shirt } = full(p);
      const bear = { ...next, wear, fur, shirt };
      tx.update(ref, { bear, updatedAt: FieldValue.serverTimestamp() });
      p.bear = bear;
    }
    return { done: Boolean(next), reward: opened?.reward ?? null, bear: full(p) };
  });
  if (buy && !result.done) return Response.json({ error: "You can't buy that one right now.", bear: result.bear }, { status: 409 });
  return Response.json(result);
}
