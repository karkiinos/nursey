"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { updateProfile } from "@/lib/plans";
import { db, seedSampleLecture } from "@/lib/db";
import { NurseyLogo } from "./Navbar";

export default function AuthCard({ initialMode }: { initialMode: "login" | "signup" }) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const finishAuth = (userEmail: string, fallbackName: string) => {
    const derivedName = userEmail ? userEmail.split("@")[0].replace(/[._-]+/g, " ") : fallbackName;
    const prettyName = derivedName.charAt(0).toUpperCase() + derivedName.slice(1);
    updateProfile({
      email: userEmail || "student@nursingschool.edu",
      name: prettyName || "Future RN",
      signedIn: true,
    });
    router.push("/calendar");
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const trimmedEmail = email.trim();

    if (trimmedEmail.toLowerCase() === "sigma" && password === "sigma") {
      setBusy(true);
      updateProfile({
        email: "sigma@nursey.test",
        name: "Sigma Tester",
        school: "Nursey QA School of Nursing",
        plan: "pro",
        billingCycle: "yearly",
        signedIn: true,
      });
      if ((await db.lectures.count()) === 0) {
        await seedSampleLecture();
      }
      router.push("/calendar");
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
    setTimeout(() => {
      finishAuth(trimmedEmail, "Future RN");
    }, 250);
  };

  const onGoogle = () => {
    setBusy(true);
    setTimeout(() => {
      finishAuth("future.rn@gmail.com", "Future RN");
    }, 250);
  };

  const isSignup = mode === "signup";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-[#fff5f9] via-[#fffafc] to-[#f8f1ff] px-4 py-10">
      <div className="card-cute w-full max-w-[440px] rounded-3xl p-7 sm:p-9">
        <div className="text-center">
          <Link href="/" className="inline-flex items-center justify-center gap-2 text-2xl font-bold text-brand-900">
            <NurseyLogo size={34} />
            <span className="font-display">
              Nursey<span className="text-brand-500">.</span>
            </span>
          </Link>
          <h1 className="font-display mt-5 text-2xl font-bold text-brand-900">
            {isSignup ? "Create your account" : "Welcome back"}
          </h1>
          <p className="mt-1.5 text-sm text-[#7a5467]">
            {isSignup
              ? "Your first lecture is free — NCLEX quiz and study guide included. No card needed."
              : "Log in to access your nursing study materials"}
          </p>
        </div>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#7a5467]">Email</span>
            <input
              type="text"
              inputMode="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@email.com"
              className="mt-1.5 w-full rounded-xl border border-brand-200 bg-white px-3.5 py-2.5 text-sm text-brand-950 placeholder:text-[#b490a2] focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#7a5467]">Password</span>
            <div className="relative mt-1.5">
              <input
                type={showPw ? "text" : "password"}
                required
                autoComplete={isSignup ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isSignup ? "At least 6 characters" : "Your password"}
                className="w-full rounded-xl border border-brand-200 bg-brand-50/40 px-3.5 py-2.5 pr-11 text-sm text-brand-950 placeholder:text-[#b490a2] focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-200"
              />
              <button
                type="button"
                onClick={() => setShowPw(!showPw)}
                className="absolute inset-y-0 right-2.5 my-auto px-1.5 text-xs font-semibold text-[#8a6578] hover:text-brand-700"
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
                onClick={() => setForgotSent(true)}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                Forgot password?
              </button>
            </div>
          )}

          {forgotSent && !isSignup && (
            <p className="rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-800">
              Password reset link ready — once Supabase Auth is connected, we&apos;ll email your reset link to {email || "your inbox"}.
            </p>
          )}

          {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="btn-pink w-full rounded-full py-3 text-sm font-bold disabled:opacity-50"
          >
            {busy ? "Signing you in…" : isSignup ? "Create account" : "Log in"}
          </button>

          {isSignup && (
            <p className="text-center text-[11px] leading-relaxed text-[#8a6578]">
              By creating an account, you agree to our{" "}
              <Link href="/terms" className="underline hover:text-brand-700">Terms of Service</Link> and{" "}
              <Link href="/privacy" className="underline hover:text-brand-700">Privacy Policy</Link>.
            </p>
          )}
        </form>

        <div className="my-5 flex items-center gap-3 text-[11px] font-bold uppercase tracking-wider text-[#b08ea0]">
          <div className="h-px flex-1 bg-brand-100" />
          <span>or</span>
          <div className="h-px flex-1 bg-brand-100" />
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={onGoogle}
          className="flex w-full items-center justify-center gap-2.5 rounded-full border border-brand-200 bg-white py-2.5 text-sm font-semibold text-brand-900 shadow-xs transition hover:bg-brand-50 disabled:opacity-50"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden>
            <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.14-4.06 1.14-3.12 0-5.77-2.11-6.72-4.96H1.28v3.1A12 12 0 0 0 12 24Z" />
            <path fill="#FBBC05" d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.1Z" />
            <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.6 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.1C6.23 6.87 8.88 4.76 12 4.76Z" />
          </svg>
          Continue with Google
        </button>

        {!isSignup && (
          <p className="mt-3 text-center text-[11px] leading-relaxed text-[#8a6578]">
            New to Nursey? Continuing with Google creates an account, and you agree to the{" "}
            <Link href="/terms" className="underline hover:text-brand-700">Terms of Service</Link> and{" "}
            <Link href="/privacy" className="underline hover:text-brand-700">Privacy Policy</Link>.
          </p>
        )}

        <div className="mt-6 border-t border-brand-100 pt-5 text-center text-sm text-[#6b4658]">
          {isSignup ? (
            <>
              Already have an account?{" "}
              <button type="button" onClick={() => setMode("login")} className="font-bold text-brand-700 hover:underline">
                Log in
              </button>
            </>
          ) : (
            <>
              Don&apos;t have an account?{" "}
              <button type="button" onClick={() => setMode("signup")} className="font-bold text-brand-700 hover:underline">
                Sign up
              </button>
            </>
          )}
        </div>
      </div>

      <div className="mt-6 flex items-center gap-4 text-xs text-[#8a6578]">
        <Link href="/pricing" className="hover:text-brand-700">Pricing</Link>
        <span>·</span>
        <Link href="/terms" className="hover:text-brand-700">Terms</Link>
        <span>·</span>
        <Link href="/privacy" className="hover:text-brand-700">Privacy</Link>
      </div>
    </div>
  );
}
