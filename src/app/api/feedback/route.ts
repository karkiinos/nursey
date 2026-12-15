import { FieldValue } from "firebase-admin/firestore";
import { currentUser } from "@/lib/account";
import { adminDb, firebaseConfigured } from "@/lib/firebase/admin";
import { checkRateLimit } from "@/lib/ratelimit";

const MAX_CHARS = 4000;

/** Saves a student's message to Firestore (collection "feedback"). Read them in the Firebase console. */
export async function POST(req: Request) {
  if (!firebaseConfigured()) return Response.json({ error: "Feedback isn't set up yet." }, { status: 503 });
  const user = await currentUser();
  if (!user) return Response.json({ error: "Please log in to send feedback.", code: "login_required" }, { status: 401 });
  const limited = checkRateLimit(`feedback:${user.uid}`);
  if (limited) return limited;

  const body = (await req.json().catch(() => null)) as { message?: unknown; page?: unknown } | null;
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message) return Response.json({ error: "Write a message first." }, { status: 400 });
  if (message.length > MAX_CHARS) {
    return Response.json({ error: `Please keep it under ${MAX_CHARS} characters.` }, { status: 400 });
  }

  try {
    await adminDb().collection("feedback").add({
      message,
      email: user.email,
      uid: user.uid,
      page: typeof body?.page === "string" ? body.page.slice(0, 200) : null,
      createdAt: FieldValue.serverTimestamp(),
    });
    return Response.json({ ok: true });
  } catch (err) {
    console.error("saving feedback failed", err);
    return Response.json({ error: "Couldn't send that. Please try again." }, { status: 500 });
  }
}
