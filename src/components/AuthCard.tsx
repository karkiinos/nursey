"use client";
import StudyBear from "@/components/StudyBear";
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { readProfile, refreshAccount, updateProfile } from "@/lib/plans";
import { firebaseAuth, firebaseConfigured, startServerSession } from "@/lib/firebase/client";
import { NurseyLogo } from "./Navbar";

/** Where to go after logging in. Only ever a page on this site (never another website). */
function nextPath() {
  const n = new URLSearchParams(window.location.search).get("next");
  if (!n) return "/calendar";
  try {
    const url = new URL(n, window.location.origin);
    const path = url.pathname + url.search + url.hash;
    // A path that starts with two slashes (or slash + backslash) would be read as another website.
    if (url.origin === window.location.origin && !/^[/\\]{2}/.test(path)) return path;
  } catch {
    // Not a real address.
  }
  return "/calendar";
}

/** Set while Google sends the student away and back (redirect login), so the page knows to finish it. */
const GOOGLE_REDIRECT_KEY = "nursely_google_redirect";

/** Home-screen app on iPhone (and installed web apps): the Google popup can't open there. */
function runningStandalone() {
  return (
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches
  );
}

/**
 * The browser built into TikTok, Instagram, etc. Google refuses to log anyone in there, so those
 * visitors are asked to open Nursely in their real browser instead.
 */
function insideAnotherApp() {
  return /TikTok|musical_ly|Bytedance|BytedanceWebview|Instagram|FBAN|FBAV|FB_IAB|Snapchat|Pinterest\/|LinkedInApp|Twitter for|; wv\)/i.test(navigator.userAgent);
}
const neverChanges = () => () => {};

/** Firebase error codes in plain words. Returns "" for ones to ignore (e.g. the Google popup was closed). */
function friendlyError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? "";
  switch (code) {
    case "auth/too-many-requests":
      return "Too many tries. Please wait a few minutes and try again.";
    case "auth/network-request-failed":
      return "No connection. Check your internet and try again.";
    case "auth/operation-not-allowed":
      return "Google login isn't switched on right now. Please try again soon.";
    case "auth/popup-blocked":
      return "Your browser blocked the Google window. Allow pop-ups for this site and try again.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
    case "auth/redirect-cancelled-by-user":
      return "";
    default:
      return err instanceof Error ? err.message : String(err);
  }
}

export default function AuthCard({ initialMode }: { initialMode: "login" | "signup" }) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const inApp = useSyncExternalStore(neverChanges, insideAnotherApp, () => false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  /** Firebase said yes: swap that for Nursely's login cookie, then go on. */
  const finishAuth = async (userEmail: string) => {
    const auth = firebaseAuth();
    const res = await startServerSession();
    if (!res.ok) {
      setError(res.error || "Couldn't log you in. Please try again.");
      await firebaseSignOut(auth).catch(() => {});
      return;
    }
    // From here on the server's cookie is the login; the browser copy isn't needed.
    await firebaseSignOut(auth).catch(() => {});
    // Friendly display name from the email, unless the student already set one on this device.
    const current = readProfile();
    if (!current.name || current.name === "Future RN") {
      const derived = userEmail.split("@")[0].replace(/[._-]+/g, " ");
      updateProfile({ name: derived.charAt(0).toUpperCase() + derived.slice(1) || "Future RN" });
    }
    await refreshAccount();
    router.push(nextPath());
    router.refresh();
  };

  // Back from Google after a redirect login (home-screen app, or the popup was blocked): finish logging in.
  useEffect(() => {
    if (!firebaseConfigured) return;
    try {
      if (sessionStorage.getItem(GOOGLE_REDIRECT_KEY) !== "1") return;
      sessionStorage.removeItem(GOOGLE_REDIRECT_KEY);
    } catch {
      return;
    }
    setBusy(true);
    getRedirectResult(firebaseAuth())
      .then((result) => (result ? finishAuth(result.user.email ?? "") : undefined))
      .catch((err) => setError(friendlyError(err)))
      .finally(() => setBusy(false));
    // Runs once when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Sends the student to Google in this same window; the effect above finishes when they come back. */
  const googleRedirect = async (provider: GoogleAuthProvider) => {
    try {
      sessionStorage.setItem(GOOGLE_REDIRECT_KEY, "1");
    } catch {
      // Without storage the result is still read by Firebase; worst case they tap Google again.
    }
    await signInWithRedirect(firebaseAuth(), provider);
  };

  // "Continue with Google": pick your Gmail and you're in. New students get an account on the spot.
  const onGoogle = async () => {
    setError("");
    if (!firebaseConfigured) {
      setError("Accounts aren't switched on yet. Please try again soon.");
      return;
    }
    setBusy(true);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      if (runningStandalone()) {
        await googleRedirect(provider);
        return; // The page is leaving for Google.
      }
      const { user } = await signInWithPopup(firebaseAuth(), provider);
      await finishAuth(user.email ?? "");
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
        try {
          await googleRedirect(provider);
          return;
        } catch (redirectErr) {
          setError(friendlyError(redirectErr));
        }
      } else {
        setError(friendlyError(err));
      }
    }
    setBusy(false);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setError("Couldn't copy the link. Type www.nursely.me into your browser instead.");
    }
  };

  const isSignup = mode === "signup";

  return (
    <div className="auth-sky flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <Link href="/" className="study-logo mb-5">
        <NurseyLogo size={34} />Nursely
      </Link>
      <div className="card-cute w-full max-w-[455px] rounded-[2rem] p-7 sm:p-9">
        <div className="text-center">
          <StudyBear plain className="mx-auto mb-4 w-28" />
          <h1 className="text-3xl font-bold tracking-[-0.05em] text-ink">
            {isSignup ? "Create your account" : "Welcome back"}
          </h1>
          <p className="mt-1.5 text-sm text-ink-soft">
            {isSignup
              ? "Your first lecture is free — NCLEX quiz and study guide included. No card needed."
              : "Log in to access your nursing study materials"}
          </p>
        </div>

        {inApp && (
          <div className="mt-6 rounded-2xl bg-brand-50 px-4 py-3 text-center text-sm text-brand-800">
            <p className="font-bold">Open Nursely in your browser to log in</p>
            <p className="mt-1 text-xs leading-relaxed">
              Google doesn&apos;t allow logins inside this app. Tap the menu (••• or share) and choose &quot;Open in browser&quot;, or copy the link and paste it into Safari or Chrome.
            </p>
            <button type="button" onClick={copyLink} className="btn-pink mt-3 rounded-full px-5 py-2 text-xs font-bold">
              {copied ? "Link copied" : "Copy link"}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onGoogle}
          disabled={busy}
          className="btn-soft mt-6 flex w-full items-center justify-center gap-2.5 rounded-full py-3 text-sm disabled:opacity-50"
        >
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
          </svg>
          {busy ? "One moment…" : "Continue with Google"}
        </button>

        {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}

        {!isSignup && (
          <p className="mt-4 text-center text-xs leading-relaxed text-ink-soft">
            Used a password before? Continue with Google using the same email address.
          </p>
        )}

        <p className="mt-4 text-center text-[11px] leading-relaxed text-ink-mute">
          By continuing, you agree to our{" "}
          <Link href="/terms" className="underline hover:text-brand-700">Terms of Service</Link> and{" "}
          <Link href="/privacy" className="underline hover:text-brand-700">Privacy Policy</Link>.
        </p>

        <div className="mt-6 border-t border-brand-100 pt-5 text-center text-sm text-ink-soft">
          {isSignup ? (
            <>
              Already have an account?{" "}
              <button type="button" onClick={() => { setMode("login"); setError(""); }} className="font-bold text-brand-700 hover:underline">
                Log in
              </button>
            </>
          ) : (
            <>
              Don&apos;t have an account?{" "}
              <button type="button" onClick={() => { setMode("signup"); setError(""); }} className="font-bold text-brand-700 hover:underline">
                Sign up
              </button>
            </>
          )}
        </div>
      </div>

      <div className="mt-6 flex items-center gap-4 text-xs text-ink-mute">
        <Link href="/pricing" className="hover:text-brand-700">Pricing</Link>
        <span>·</span>
        <Link href="/terms" className="hover:text-brand-700">Terms</Link>
        <span>·</span>
        <Link href="/privacy" className="hover:text-brand-700">Privacy</Link>
      </div>
    </div>
  );
}
