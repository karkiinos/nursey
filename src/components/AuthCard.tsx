"use client";
import StudyBear from "@/components/StudyBear";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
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

/** Where Firebase's "confirm email" and "reset password" pages send the student afterwards. */
function loginLink() {
  return { url: `${window.location.origin}/login?next=${encodeURIComponent(nextPath())}` };
}

/** Firebase error codes in plain words. Returns "" for ones to ignore (e.g. the Google popup was closed). */
function friendlyError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "That email and password don't match. Try again or reset your password.";
    case "auth/email-already-in-use":
      return "There's already an account with that email. Log in instead.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/weak-password":
      return "Please pick a stronger password (at least 6 characters).";
    case "auth/too-many-requests":
      return "Too many tries. Please wait a few minutes and try again.";
    case "auth/network-request-failed":
      return "No connection. Check your internet and try again.";
    case "auth/operation-not-allowed":
      return "That sign-in method isn't switched on yet. Please use another one for now.";
    case "auth/popup-blocked":
      return "Your browser blocked the Google window. Allow pop-ups for this site and try again.";
    case "auth/account-exists-with-different-credential":
      return "That email already has an account with a password. Log in with your email instead.";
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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  /** Firebase said yes: swap that for Nursely's login cookie, then go on. */
  const finishAuth = async (userEmail: string) => {
    const auth = firebaseAuth();
    const res = await startServerSession();
    if (!res.ok) {
      if (res.code === "email_unverified" && auth.currentUser) {
        await sendEmailVerification(auth.currentUser, loginLink()).catch(() => {});
        setNotice(`Please confirm your email first. We just sent a new link to ${userEmail}.`);
      } else {
        setError(res.error || "Couldn't log you in. Please try again.");
      }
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

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    const trimmedEmail = email.trim();
    if (!firebaseConfigured) {
      setError("Accounts aren't switched on yet. Please try again soon.");
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setBusy(true);
    const auth = firebaseAuth();
    try {
      if (mode === "signup") {
        const { user } = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await sendEmailVerification(user, loginLink());
        await firebaseSignOut(auth);
        setMode("login");
        setNotice(`Almost there! We sent a confirmation link to ${trimmedEmail}. Open it, then log in here.`);
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
        await finishAuth(trimmedEmail);
      }
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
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
    setNotice("");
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

  const onForgot = async () => {
    setError("");
    setNotice("");
    const trimmedEmail = email.trim();
    if (!trimmedEmail.includes("@")) {
      setError("Type your email above first, then tap Forgot password.");
      return;
    }
    if (!firebaseConfigured) {
      setError("Accounts aren't switched on yet. Please try again soon.");
      return;
    }
    setBusy(true);
    try {
      await sendPasswordResetEmail(firebaseAuth(), trimmedEmail, loginLink());
      setNotice(`If there's an account for ${trimmedEmail}, a password reset link is on its way.`);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      // Don't reveal whether an account exists.
      if (code === "auth/user-not-found") setNotice(`If there's an account for ${trimmedEmail}, a password reset link is on its way.`);
      else setError(friendlyError(err));
    } finally {
      setBusy(false);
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
          <StudyBear className="mx-auto mb-4 w-28" />
          <h1 className="text-3xl font-bold tracking-[-0.05em] text-ink">
            {isSignup ? "Create your account" : "Welcome back"}
          </h1>
          <p className="mt-1.5 text-sm text-ink-soft">
            {isSignup
              ? "Your first lecture is free — NCLEX quiz and study guide included. No card needed."
              : "Log in to access your nursing study materials"}
          </p>
        </div>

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
          Continue with Google
        </button>

        <div className="my-5 flex items-center gap-3 text-[11px] font-bold uppercase tracking-wider text-ink-mute">
          <span className="h-px flex-1 bg-line" />
          or use email
          <span className="h-px flex-1 bg-line" />
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <label className="block">
            <span className="text-sm font-semibold text-ink">Email</span>
            <input
              type="text"
              inputMode="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@email.com"
              className="mt-1.5 w-full rounded-xl border border-brand-200 bg-white px-3.5 py-2.5 text-sm text-brand-950 placeholder:text-ink-mute focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold text-ink">Password</span>
            <div className="relative mt-1.5">
              <input
                type={showPw ? "text" : "password"}
                required
                autoComplete={isSignup ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isSignup ? "At least 6 characters" : "Your password"}
                className="w-full rounded-xl border border-brand-200 bg-brand-50/40 px-3.5 py-2.5 pr-11 text-sm text-brand-950 placeholder:text-ink-mute focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-200"
              />
              <button
                type="button"
                onClick={() => setShowPw(!showPw)}
                className="absolute inset-y-0 right-2.5 my-auto px-1.5 text-xs font-semibold text-ink-mute hover:text-brand-700"
                aria-label={showPw ? "Hide password" : "Show password"}
              >
                {showPw ? "Hide" : "Show"}
              </button>
            </div>
          </label>

          {!isSignup && (
            <div className="text-right">
              <button
                type="button"
                onClick={onForgot}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                Forgot password?
              </button>
            </div>
          )}

          {notice && <p className="rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-800">{notice}</p>}

          {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="btn-pink w-full rounded-full py-3 text-sm font-bold disabled:opacity-50"
          >
            {busy ? "One moment…" : isSignup ? "Create account" : "Log in"}
          </button>

          {isSignup && (
            <p className="text-center text-[11px] leading-relaxed text-ink-mute">
              By creating an account, you agree to our{" "}
              <Link href="/terms" className="underline hover:text-brand-700">Terms of Service</Link> and{" "}
              <Link href="/privacy" className="underline hover:text-brand-700">Privacy Policy</Link>.
            </p>
          )}
        </form>

        <div className="mt-6 border-t border-brand-100 pt-5 text-center text-sm text-ink-soft">
          {isSignup ? (
            <>
              Already have an account?{" "}
              <button type="button" onClick={() => { setMode("login"); setNotice(""); setError(""); }} className="font-bold text-brand-700 hover:underline">
                Log in
              </button>
            </>
          ) : (
            <>
              Don&apos;t have an account?{" "}
              <button type="button" onClick={() => { setMode("signup"); setNotice(""); setError(""); }} className="font-bold text-brand-700 hover:underline">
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
