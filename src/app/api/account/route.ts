import { cookies } from "next/headers";
import { FieldValue } from "firebase-admin/firestore";
import { currentUser, customerDoc, userDoc, type Profile } from "@/lib/account";
import { adminAuth, adminDb, firebaseConfigured, SESSION_COOKIE } from "@/lib/firebase/admin";
import { stripe, stripeConfigured } from "@/lib/stripe";

export const dynamic = "force-dynamic";

/** Stripe statuses that can still charge the student. */
const LIVE = new Set(["active", "trialing", "past_due", "unpaid", "incomplete", "paused"]);

/**
 * Deletes the signed-in student's account: cancels any Stripe subscription right away (no refund, per the Terms),
 * then removes their account row, their feedback messages and their Firebase login. Lectures live in the
 * browser, so the page clears those itself. Stripe keeps its own invoices and receipts, as the law requires.
 */
export async function DELETE() {
  if (!firebaseConfigured()) return Response.json({ error: "Accounts aren't set up yet." }, { status: 503 });
  const user = await currentUser();
  if (!user) return Response.json({ error: "Please log in first.", code: "login_required" }, { status: 401 });
  try {
    const db = adminDb();
    const p = (await userDoc(user.uid).get()).data() as Profile | undefined;

    // Billing first: if anything below fails, the student is never left paying for an account that's gone.
    if (p?.stripeCustomerId) {
      if (!stripeConfigured()) throw new Error("Stripe isn't configured, so the subscription can't be cancelled");
      const subs = await stripe().subscriptions.list({ customer: p.stripeCustomerId, status: "all", limit: 100 });
      for (const s of subs.data) if (LIVE.has(s.status)) await stripe().subscriptions.cancel(s.id);
    }

    const batch = db.batch();
    batch.delete(userDoc(user.uid));
    if (p?.stripeCustomerId) batch.delete(customerDoc(p.stripeCustomerId));
    if (p?.unlimited) batch.set(db.collection("config").doc("accessCode"), { uids: FieldValue.arrayRemove(user.uid) }, { merge: true });
    const feedback = await db.collection("feedback").where("uid", "==", user.uid).limit(400).get();
    feedback.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();

    await adminAuth().deleteUser(user.uid);
    (await cookies()).delete(SESSION_COOKIE);
    return Response.json({ ok: true });
  } catch (err) {
    console.error("deleting account failed", err);
    return Response.json({ error: "Couldn't delete your account right now. Please try again." }, { status: 500 });
  }
}
