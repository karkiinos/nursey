"use client";
import { CircleCheck } from "lucide-react";
import { PRICING, type BillingCycle } from "@/lib/plans";

const PLANS: { cycle: BillingCycle; name: string; price: number; per: string; note: string }[] = [
  { cycle: "monthly", name: "Monthly", price: PRICING.pro.priceMonthly, per: "a month", note: "Cancel anytime" },
  { cycle: "yearly", name: "Yearly", price: PRICING.pro.priceYearlyTotal, per: "a year", note: `Save ${PRICING.pro.savingsPercent}%` },
];

/** Both ways to pay, side by side with their prices, so neither one can be missed. */
export default function PlanPicker({ value, onChange }: { value: BillingCycle; onChange: (cycle: BillingCycle) => void }) {
  return (
    <div role="group" aria-label="Choose how you pay" className="grid grid-cols-2 gap-3">
      {PLANS.map((p) => {
        const on = value === p.cycle;
        return (
          <button
            key={p.cycle}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(p.cycle)}
            className={`rounded-2xl border-2 p-3.5 text-left transition ${on ? "border-brand-600 bg-brand-50" : "border-brand-200 bg-white hover:border-brand-400"}`}
          >
            <span className="flex items-center justify-between text-sm font-bold text-ink">
              {p.name}
              {on ? <CircleCheck aria-hidden size={20} className="text-brand-600" /> : <span aria-hidden className="h-[18px] w-[18px] rounded-full border-2 border-brand-200" />}
            </span>
            <span className="mt-1.5 block text-2xl font-extrabold text-ink sm:text-3xl">${p.price}</span>
            <span className="block text-sm text-ink-soft">{p.per}</span>
            <span className="mt-1.5 block text-xs font-bold text-brand-700">{p.note}</span>
          </button>
        );
      })}
    </div>
  );
}
