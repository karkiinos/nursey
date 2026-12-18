import { FieldValue } from "firebase-admin/firestore";
import { currentUser, getProfile, userDoc, type Profile } from "@/lib/account";
import { cleanLook, dayIn, openCrate, readBear, unlockAll } from "@/lib/bear";
import { adminDb, firebaseConfigured } from "@/lib/firebase/admin";

export const dynamic = "force-dynamic";

const notReady = () => Response.json({ error: "Accounts aren't set up yet." }, { status: 503 });
const loginFirst = () => Response.json({ error: "Please log in first.", code: "login_required" }, { status: 401 });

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
  await getProfile(user.uid, user.email);
  await adminDb().runTransaction(async (tx) => {
    const ref = userDoc(user.uid);
    const p = (await tx.get(ref)).data() as Profile;
    tx.update(ref, { bear: { ...readBear(p.bear), ...cleanLook(look, closet(p).owned) }, updatedAt: FieldValue.serverTimestamp() });
  });
  return Response.json({ ok: true });
}

/** Open today's crate. The server picks the prize, so it can't be rolled twice. */
export async function POST(req: Request) {
  if (!firebaseConfigured()) return notReady();
  const user = await currentUser();
  if (!user) return loginFirst();
  const body = (await req.json().catch(() => null)) as { timeZone?: unknown } | null;
  const day = dayIn(typeof body?.timeZone === "string" ? body.timeZone : "UTC");
  await getProfile(user.uid, user.email);
  const result = await adminDb().runTransaction(async (tx) => {
    const ref = userDoc(user.uid);
    const bear = full((await tx.get(ref)).data() as Profile);
    const opened = openCrate(bear, day);
    if (opened) tx.update(ref, { bear: opened.bear, updatedAt: FieldValue.serverTimestamp() });
    return opened ?? { prize: null, bear };
  });
  return Response.json(result);
}
