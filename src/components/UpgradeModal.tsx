"use client";
import { useState } from "react";
import Link from "next/link";
import { GATE_COPY, PRICING, useStudentProfile, type BillingCycle, type GateFeature } from "@/lib/plans";

export default function UpgradeModal({
  feature,
  onClose,
}: {
  feature: GateFeature;
  onClose: () => void;
}) {
  const { update } = useStudentProfile();
  const [cycle, setCycle] = useState<BillingCycle>("yearly");
  const copy = GATE_COPY[feature];

  const activateDemoPro = () => {
    update({ plan: "pro", billingCycle: cycle });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#331022]/40 p-4 backdrop-blur-xs" onClick={onClose}>
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-brand-200 bg-white shadow-2xl shadow-brand-900/15"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-br from-brand-100 via-brand-50 to-lavender-100 p-6 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-xs font-bold uppercase tracking-wide text-brand-700 shadow-xs">
            ✨ {copy.badge}
          </div>
          <h2 className="mt-3 text-xl font-extrabold text-brand-900">{copy.title}</h2>
          <p className="mt-1.5 text-sm text-[#6b4658]">{copy.subtitle}</p>
        </div>

        <div className="space-y-4 p-6">
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-brand-50 p-1">
            <button
              onClick={() => setCycle("yearly")}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                cycle === "yearly" ? "bg-white text-brand-700 shadow-xs" : "text-[#7a5467]"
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
                cycle === "monthly" ? "bg-white text-brand-700 shadow-xs" : "text-[#7a5467]"
              }`}
            >
              Monthly · ${PRICING.pro.priceMonthly}/mo
            </button>
          </div>

          <ul className="space-y-1.5 text-sm text-[#4a2b3b]">
            <li>💗 Unlimited nursing lectures (up to 35/mo fair use)</li>
            <li>🩺 Up to 100 fresh NCLEX MC &amp; SATA questions per lecture</li>
            <li>📚 Multi-lecture Exam Review, Quiz My Gaps &amp; Learn Mode</li>
            <li>🎧 Hands-free Listen audio + Exam Calendar + Cohort Share Links</li>
          </ul>

          <div className="space-y-2 pt-1">
            <button
              onClick={activateDemoPro}
              className="btn-pink w-full rounded-2xl py-3 text-sm font-bold"
            >
              {cycle === "yearly"
                ? `Unlock Future RN Pro — $${PRICING.pro.priceYearlyTotal}/yr (Preview)`
                : `Unlock Future RN Pro — $${PRICING.pro.priceMonthly}/mo (Preview)`}
            </button>
            <p className="text-center text-[11px] text-[#8a6578]">
              Stripe checkout plugs in at launch — clicking above unlocks Pro instantly in Preview Mode.
            </p>
            <div className="flex items-center justify-between pt-1 text-xs">
              <Link href="/pricing" onClick={onClose} className="font-semibold text-brand-600 hover:underline">
                Compare Free vs. Pro →
              </Link>
              <button onClick={onClose} className="text-[#8a6578] hover:text-brand-900">
                Maybe later
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
