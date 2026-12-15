"use client";
import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";

// The four public values from Firebase console -> Project settings -> Your apps -> Web app.
// They are safe in the browser: Firestore rules and the server decide what anyone can do.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseConfigured = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);

let app: FirebaseApp | null = null;

/** Firebase Auth in the browser (log in, sign up, Google, password reset). */
export function firebaseAuth(): Auth {
  if (!firebaseConfigured) throw new Error("Accounts aren't set up yet (Firebase keys missing in .env.local).");
  if (!app) app = getApps()[0] ?? initializeApp(config);
  return getAuth(app);
}

/**
 * Swaps a fresh Firebase sign-in for Nursely's own login cookie (made by /api/auth/session).
 * The server only ever trusts that cookie, never the browser's word.
 */
export async function startServerSession(): Promise<{ ok: boolean; code?: string; error?: string }> {
  const user = firebaseAuth().currentUser;
  if (!user) return { ok: false, error: "Not signed in." };
  const idToken = await user.getIdToken(true);
  const res = await fetch("/api/auth/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  const data = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
  return { ok: res.ok, ...data };
}

export async function endServerSession() {
  await fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
}
