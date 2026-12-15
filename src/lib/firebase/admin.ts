import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

/**
 * Server keys: Firebase console -> Project settings -> Service accounts -> Generate new private key.
 * From that JSON file put client_email in FIREBASE_CLIENT_EMAIL and private_key in FIREBASE_PRIVATE_KEY.
 * SERVER ONLY. Never send these to the browser.
 */
export function firebaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY,
  );
}

let app: App | null = null;

function adminApp(): App {
  if (!app) {
    app =
      getApps()[0] ??
      initializeApp({
        credential: cert({
          projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          // Hosting dashboards (Vercel etc.) often store the key with literal "\n" instead of line breaks.
          privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
        }),
      });
  }
  return app;
}

export const adminAuth = () => getAuth(adminApp());
export const adminDb = () => getFirestore(adminApp());

/** Name of Nursely's own login cookie. "__session" is also the one name Firebase Hosting passes through. */
export const SESSION_COOKIE = "__session";
/** How long a login lasts before the student signs in again (Firebase allows up to 14 days). */
export const SESSION_DAYS = 14;
