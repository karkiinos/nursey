"use client";
import StudyDialog from "@/components/StudyDialog";
import { useState } from "react";
import Link from "next/link";
import { GATE_COPY, PRICING, type BillingCycle, type GateFeature } from "@/lib/plans";
import { startCheckout, useResetOnBackForward } from "@/lib/billing";

export default function UpgradeModal({
  feature,
  onClose,
}: {
  feature: GateFeature;
  onClose: () => void;
}) {
  const [cycle, setCycle] = useState<BillingCycle>("yearly");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const copy = GATE_COPY[feature];

  // Real payment: Stripe Checkout. Pro switches on when Stripe confirms the subscription.
  const upgrade = async () => {
    setBusy(true);
    setError("");
    const err = await startCheckout(cycle);
    if (err) {
      setError(err);
      setBusy(false);
    }
  };
  // Came back from Stripe with the Back button: the page is restored as it was, still busy.
  useResetOnBackForward(() => setBusy(false));

  return (
    <StudyDialog label={copy.title} onClose={onClose}>
      <div className="w-full max-w-md card-cute overflow-hidden rounded-3xl bg-white">
        <div className="bg-brand-50 border-b border-line p-6 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-brand-700 shadow-xs">
            ✨ {copy.badge}
          </div>
          <h2 className="mt-3 text-xl font-extrabold text-brand-900">{copy.title}</h2>
          <p className="mt-1.5 text-sm text-ink-soft">{copy.subtitle}</p>
        </div>

        <div className="space-y-4 p-6">
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-brand-50 p-1">
            <button
              onClick={() => setCycle("yearly")}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                cycle === "yearly" ? "bg-white text-brand-700 shadow-xs" : "text-ink-soft"
              }`}
            >
              Yearly · ${PRICING.pro.priceYearlyMonthly}/mo
              <span className="ml-1 rounded-full bg-brand-100 px-1.5 py-0.5 text-[10px] text-brand-700">
                Save {PRICING.pro.savingsPercent}%
              </span>
            </button>
            <button
              onClick={() => setCycle("monthly")}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                cycle === "monthly" ? "bg-white text-brand-700 shadow-xs" : "text-ink-soft"
              }`}
            >
              Monthly · ${PRICING.pro.priceMonthly}/mo
            </button>
          </div>

          <ul className="space-y-1.5 text-sm text-ink">
            <li>💗 Unlimited nursing lectures (up to 35/mo fair use)</li>
            <li>🩺 Up to 100 fresh NCLEX MC &amp; SATA questions per lecture</li>
            <li>📚 Multi-lecture Exam Review, Quiz My Gaps &amp; Learn Mode</li>
            <li>🦴 Unlimited anatomy practice on the 3D body</li>
            <li>🎧 Hands-free Listen audio + Exam Calendar + Cohort Share Links</li>
          </ul>

          <div className="space-y-2 pt-1">
            {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}
            <button
              onClick={upgrade}
              disabled={busy}
              className="btn-pink w-full rounded-2xl py-3 text-sm font-bold disabled:opacity-50"
            >
              {busy ? "Opening secure checkout…" : cycle === "yearly"
                ? `Unlock Future RN Pro — $${PRICING.pro.priceYearlyTotal}/yr`
                : `Unlock Future RN Pro — $${PRICING.pro.priceMonthly}/mo`}
            </button>
            <p className="text-center text-[11px] text-ink-mute">
              Cancel anytime · Your lectures and flashcards stay saved if you ever downgrade.
            </p>
            <div className="flex items-center justify-between pt-1 text-xs">
              <Link href="/pricing" onClick={onClose} className="font-semibold text-brand-600 hover:underline">
                Compare Free vs. Pro →
              </Link>
              <button onClick={onClose} className="text-ink-mute hover:text-brand-900">
                Maybe later
              </button>
            </div>
          </div>
        </div>
      </div>
    </StudyDialog>
  );
}
