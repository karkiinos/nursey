import { cookies } from "next/headers";
import { adminAuth, firebaseConfigured, SESSION_COOKIE, SESSION_DAYS } from "@/lib/firebase/admin";
import { getProfile } from "@/lib/account";

export const dynamic = "force-dynamic";

/**
 * Log in: the browser signs in with Firebase, then sends its fresh ID token here.
 * We check it with Firebase and set Nursely's own httpOnly login cookie (scripts can't read it).
 */
export async function POST(req: Request) {
  if (!firebaseConfigured()) return Response.json({ error: "Accounts aren't set up yet." }, { status: 503 });
  const { idToken } = (await req.json().catch(() => ({}))) as { idToken?: string };
  if (!idToken) return Response.json({ error: "Missing sign-in token." }, { status: 400 });

  let decoded;
  try {
    decoded = await adminAuth().verifyIdToken(idToken, true);
  } catch {
    return Response.json({ error: "Your sign-in expired. Please try again." }, { status: 401 });
  }

  // Only a sign-in from the last 5 minutes can start a session (a stolen old token can't).
  if (Date.now() / 1000 - decoded.auth_time > 5 * 60) {
    return Response.json({ error: "Please sign in again.", code: "stale" }, { status: 401 });
  }
  // Email + password accounts must confirm their email first (Google accounts already are).
  if (decoded.firebase.sign_in_provider === "password" && !decoded.email_verified) {
    return Response.json(
      { error: "Please confirm your email first. Check your inbox for the link.", code: "email_unverified" },
      { status: 403 },
    );
  }

  const expiresIn = SESSION_DAYS * 24 * 60 * 60 * 1000;
  const sessionCookie = await adminAuth().createSessionCookie(idToken, { expiresIn });
  (await cookies()).set(SESSION_COOKIE, sessionCookie, {
    maxAge: expiresIn / 1000,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
  // Make sure the account row exists right away.
  await getProfile(decoded.uid, decoded.email ?? null);
  return Response.json({ ok: true });
}

/** Log out on this device. */
export async function DELETE() {
  (await cookies()).delete(SESSION_COOKIE);
  return Response.json({ ok: true });
}
