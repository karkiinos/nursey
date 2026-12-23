"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import PlanPicker from "./PlanPicker";
import PageLoading from "./PageLoading";
import StudyBear from "./StudyBear";
import { GATE_COPY, PRICING, refreshAccount, useStudentProfile, type BillingCycle, type GateFeature } from "@/lib/plans";
import { startCheckout, useResetOnBackForward } from "@/lib/billing";

/** Plan picker, what Pro includes, and the button that opens Stripe Checkout. Pro switches on when Stripe confirms the payment. */
export function UpgradeOffer() {
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const upgrade = async () => {
    setBusy(true);
    setError("");
    const err = await startCheckout(cycle).catch(() => "Couldn't open checkout. Check your connection and try again.");
    if (err) {
      setError(err);
      setBusy(false);
    }
  };
  // Came back from Stripe with the Back button: the page is restored as it was, still busy.
  useResetOnBackForward(() => setBusy(false));

  return (
    <div className="space-y-4">
      <PlanPicker value={cycle} onChange={setCycle} />
      <ul className="space-y-1.5 text-left text-sm text-ink">
        <li>💗 Upload every lecture (generous monthly AI allowance)</li>
        <li>🩺 Up to 100 fresh NCLEX MC &amp; SATA questions per lecture</li>
        <li>💬 Ask My Notes tutor, Learn Mode &amp; Quiz My Gaps</li>
        <li>📚 Exam Review, class folders &amp; Exam Calendar</li>
        <li>🦴 Unlimited anatomy practice on the 3D body</li>
        <li>🎧 Listen audio, quiz share links &amp; your study bear</li>
      </ul>
      {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}
      <button onClick={upgrade} disabled={busy} className="btn-pink w-full rounded-2xl py-3 text-sm font-bold disabled:opacity-50">
        {busy
          ? "Opening secure checkout…"
          : cycle === "yearly"
            ? `Unlock Future RN Pro — $${PRICING.pro.priceYearlyTotal}/yr`
            : `Unlock Future RN Pro — $${PRICING.pro.priceMonthly}/mo`}
      </button>
      <p className="text-center text-[11px] text-ink-mute">Cancel anytime · Your lectures and flashcards stay saved if you ever downgrade.</p>
    </div>
  );
}

/** Fills a page or tab that is only for Pro. */
export default function Paywall({ feature }: { feature: GateFeature }) {
  const { account, limits } = useStudentProfile();
  const copy = GATE_COPY[feature];
  const freeLeft = (account.usage?.lectures ?? 0) < limits.maxLectures;
  return (
    <section data-paywall={feature} className="card-cute mx-auto max-w-lg rounded-3xl p-6 text-center sm:p-8">
      <StudyBear reading className="mx-auto w-28" />
      <div className="mt-3 inline-block rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-700">🔒 {copy.badge}</div>
      <h1 className="font-display mt-3 text-2xl font-extrabold text-ink">{copy.title}</h1>
      <p className="mb-5 mt-1.5 text-sm text-ink-soft">{copy.subtitle}</p>
      <UpgradeOffer />
      <Link href={freeLeft ? "/upload" : "/library"} className="mt-3 inline-block text-xs font-bold text-brand-700 hover:underline">
        {freeLeft ? "Try it with 1 free lecture first" : "Back to my library"}
      </Link>
    </section>
  );
}

/** Shows its children to Pro students only. */
export function ProGate({ feature, children }: { feature: GateFeature; children: ReactNode }) {
  const { account, isPro } = useStudentProfile();
  if (isPro) return <>{children}</>;
  if (!account.loaded) return <PageLoading />;
  // Couldn't ask the server: never tell someone who may be paying that they aren't.
  if (account.failed) return <PlanUnknown />;
  return <Paywall feature={feature} />;
}

function PlanUnknown() {
  return (
    <section role="alert" className="card-cute mx-auto max-w-lg rounded-3xl p-8 text-center">
      <h1 className="font-display text-xl font-extrabold text-ink">We couldn&apos;t check your plan</h1>
      <p className="mt-1.5 text-sm text-ink-soft">Check your connection, then try again.</p>
      <button onClick={() => void refreshAccount()} className="btn-pink mt-4 rounded-full px-6 py-2.5 text-sm font-bold">Try again</button>
    </section>
  );
}
