import { createHash, timingSafeEqual } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { currentUser, getProfile, userDoc, type Profile } from "@/lib/account";
import { adminDb, firebaseConfigured } from "@/lib/firebase/admin";

/**
 * The owner's testing code (Settings -> "Have a code?"): everything in Pro with no AI spending cap.
 * The code itself lives only in the ACCESS_CODE environment variable, never in this (public) repo.
 * Every use costs real AI money, so only MAX_ACCOUNTS can hold it at once and wrong guesses are limited for good.
 */
const MAX_ACCOUNTS = 3;
const MAX_WRONG_TRIES = 10;
const holdersDoc = () => adminDb().collection("config").doc("accessCode");

/** Capitals don't matter: phones like to add them. Compares in constant time, so response timing says nothing about how much of a guess was right. */
function sameCode(given: string, expected: string | undefined) {
  if (!expected) return false;
  const h = (s: string) => createHash("sha256").update(s.toLowerCase()).digest();
  return timingSafeEqual(h(given), h(expected));
}

export async function POST(req: Request) {
  if (!firebaseConfigured()) return Response.json({ error: "Accounts aren't set up yet." }, { status: 503 });
  const user = await currentUser();
  if (!user) return Response.json({ error: "Please log in first.", code: "login_required" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { code?: unknown } | null;
  const given = typeof body?.code === "string" ? body.code.trim() : "";
  if (!given) return Response.json({ error: "Type a code first." }, { status: 400 });
  const expected = process.env.ACCESS_CODE?.trim();
  // Not her mistake, so it doesn't use up one of her tries.
  if (!expected) return Response.json({ error: "Codes aren't switched on for this site yet." }, { status: 503 });

  try {
    await getProfile(user.uid, user.email); // makes the account row on first use
    const result = await adminDb().runTransaction(async (tx) => {
      const ref = userDoc(user.uid);
      const [snap, holders] = await Promise.all([tx.get(ref), tx.get(holdersDoc())]);
      const tries = (snap.data() as Profile).codeTries ?? 0;
      if (tries >= MAX_WRONG_TRIES) return "locked";
      if (!sameCode(given, expected)) {
        tx.update(ref, { codeTries: tries + 1 });
        return "wrong";
      }
      const uids = (holders.data()?.uids ?? []) as string[];
      if (!uids.includes(user.uid)) {
        if (uids.length >= MAX_ACCOUNTS) return "full";
        tx.set(holdersDoc(), { uids: [...uids, user.uid] });
      }
      tx.update(ref, { unlimited: true, codeTries: 0, updatedAt: FieldValue.serverTimestamp() });
      return "ok";
    });
    if (result === "ok") return Response.json({ ok: true });
    if (result === "wrong") return Response.json({ error: "That code isn't right." }, { status: 403 });
    if (result === "full") return Response.json({ error: `That code is already on ${MAX_ACCOUNTS} accounts. Turn it off on one of them first.` }, { status: 403 });
    return Response.json({ error: "Too many wrong codes on this account." }, { status: 429 });
  } catch (err) {
    console.error("access code failed", err);
    return Response.json({ error: "Couldn't check that code. Please try again." }, { status: 500 });
  }
}

/** Turns it off again, and frees the spot for another account. */
export async function DELETE() {
  if (!firebaseConfigured()) return Response.json({ error: "Accounts aren't set up yet." }, { status: 503 });
  const user = await currentUser();
  if (!user) return Response.json({ error: "Please log in first.", code: "login_required" }, { status: 401 });
  try {
    await getProfile(user.uid, user.email);
    const batch = adminDb().batch();
    batch.update(userDoc(user.uid), { unlimited: false, updatedAt: FieldValue.serverTimestamp() });
    batch.set(holdersDoc(), { uids: FieldValue.arrayRemove(user.uid) }, { merge: true });
    await batch.commit();
    return Response.json({ ok: true });
  } catch (err) {
    console.error("turning off access code failed", err);
    return Response.json({ error: "Couldn't turn that off. Please try again." }, { status: 500 });
  }
}
