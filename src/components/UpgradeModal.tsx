"use client";
import StudyDialog from "@/components/StudyDialog";
import { UpgradeOffer } from "@/components/Paywall";
import Link from "next/link";
import { GATE_COPY, type GateFeature } from "@/lib/plans";

export default function UpgradeModal({
  feature,
  onClose,
}: {
  feature: GateFeature;
  onClose: () => void;
}) {
  const copy = GATE_COPY[feature];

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

        <div className="space-y-3 p-6">
          <UpgradeOffer />
          <div className="flex items-center justify-between text-xs">
            <Link href="/pricing" onClick={onClose} className="font-semibold text-brand-600 hover:underline">
              Compare Free vs. Pro →
            </Link>
            <button onClick={onClose} className="text-ink-mute hover:text-brand-900">
              Maybe later
            </button>
          </div>
        </div>
      </div>
    </StudyDialog>
  );
}
