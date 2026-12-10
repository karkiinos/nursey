"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { readProfile, refreshAccount, updateProfile } from "@/lib/plans";
import { supabaseBrowser, supabaseConfigured } from "@/lib/supabase/browser";
import { NurseyLogo } from "./Navbar";

function nextPath() {
  const n = new URLSearchParams(window.location.search).get("next") || "/calendar";
  return n.startsWith("/") && !n.startsWith("//") ? n : "/calendar";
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

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("error") === "link") {
      setError("That email link has expired or was already used. Please try again.");
    }
  }, []);

  const finishAuth = async (userEmail: string) => {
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
    if (!supabaseConfigured) {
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
    const supabase = supabaseBrowser();
    try {
      if (mode === "signup") {
        const { data, error: err } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath())}` },
        });
        if (err) throw err;
        if (!data.session) {
          setNotice(`Almost there! We sent a confirmation link to ${trimmedEmail}. Open it to finish creating your account.`);
          return;
        }
        await finishAuth(trimmedEmail);
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email: trimmedEmail, password });
        if (err) throw err;
        await finishAuth(trimmedEmail);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(
        /invalid login credentials/i.test(msg)
          ? "That email and password don't match. Try again or reset your password."
          : /email not confirmed/i.test(msg)
            ? "Please confirm your email first. Check your inbox for the link."
            : /already registered/i.test(msg)
              ? "There's already an account with that email. Log in instead."
              : msg,
      );
    } finally {
      setBusy(false);
    }
  };

  const onForgot = async () => {
    setError("");
    setNotice("");
    const trimmedEmail = email.trim();
    if (!trimmedEmail.includes("@")) {
      setError("Type your email above first, then tap Forgot password.");
      return;
    }
    if (!supabaseConfigured) {
      setError("Accounts aren't switched on yet. Please try again soon.");
      return;
    }
    setBusy(true);
    const { error: err } = await supabaseBrowser().auth.resetPasswordForEmail(trimmedEmail, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    setBusy(false);
    if (err) setError(err.message);
    else setNotice(`If there's an account for ${trimmedEmail}, a password reset link is on its way.`);
  };

  const isSignup = mode === "signup";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="card-cute w-full max-w-[440px] rounded-3xl p-7 sm:p-9">
        <div className="text-center">
          <Link href="/" className="inline-flex items-center justify-center gap-2 text-2xl font-bold text-brand-900">
            <NurseyLogo size={34} />
            <span className="font-display">
              Nursely<span className="text-brand-500">.</span>
            </span>
          </Link>
          <h1 className="font-display mt-5 text-2xl font-bold text-brand-900">
            {isSignup ? "Create your account" : "Welcome back"}
          </h1>
          <p className="mt-1.5 text-sm text-ink-soft">
            {isSignup
              ? "Your first lecture is free — NCLEX quiz and study guide included. No card needed."
              : "Log in to access your nursing study materials"}
          </p>
        </div>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-wider text-ink-soft">Email</span>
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
            <span className="text-[11px] font-bold uppercase tracking-wider text-ink-soft">Password</span>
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
