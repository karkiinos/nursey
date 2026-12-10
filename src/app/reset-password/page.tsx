"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseBrowser, supabaseConfigured } from "@/lib/supabase/browser";
import { refreshAccount } from "@/lib/plans";
import { NurseyLogo } from "@/components/Navbar";

// The "reset password" email link signs the student in and lands here to pick a new password.
export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (!supabaseConfigured) return;
    setBusy(true);
    const { error: err } = await supabaseBrowser().auth.updateUser({ password });
    setBusy(false);
    if (err) {
      setError(/session/i.test(err.message) ? "This reset link has expired. Ask for a new one on the login page." : err.message);
      return;
    }
    await refreshAccount();
    router.push("/calendar");
  };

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
          <h1 className="font-display mt-5 text-2xl font-bold text-brand-900">Choose a new password</h1>
        </div>
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-wider text-ink-soft">New password</span>
            <input
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="mt-1.5 w-full rounded-xl border border-brand-200 bg-white px-3.5 py-2.5 text-sm text-brand-950 placeholder:text-ink-mute focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
            />
          </label>
          {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}
          <button type="submit" disabled={busy} className="btn-pink w-full rounded-full py-3 text-sm font-bold disabled:opacity-50">
            {busy ? "Saving…" : "Save new password"}
          </button>
        </form>
      </div>
    </div>
  );
}
