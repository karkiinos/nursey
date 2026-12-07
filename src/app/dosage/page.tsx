"use client";
import { useState } from "react";
import Link from "next/link";

interface CalcProblem {
  id: number;
  category: "Oral Meds" | "IV Pump (mL/hr)" | "IV Drip (gtt/min)" | "Weight-Based (Peds)";
  stem: string;
  unit: string;
  answer: number;
  tolerance: number;
  steps: string[];
}

const PROBLEMS: CalcProblem[] = [
  {
    id: 1,
    category: "Oral Meds",
    stem: "The HCP orders furosemide 60 mg PO once daily. On hand are furosemide 20 mg scored tablets. How many tablets should the nurse administer?",
    unit: "tablets",
    answer: 3,
    tolerance: 0.01,
    steps: [
      "Formula: Desired / Have × Quantity = 60 mg / 20 mg × 1 tablet",
      "60 ÷ 20 = 3 tablets",
    ],
  },
  {
    id: 2,
    category: "IV Pump (mL/hr)",
    stem: "Infuse 1,000 mL of 0.9% Normal Saline over 8 hours via an electronic IV pump. At what rate (mL/hr) should the nurse program the pump?",
    unit: "mL/hr",
    answer: 125,
    tolerance: 0.1,
    steps: [
      "Formula: Total Volume (mL) ÷ Total Time (hr)",
      "1,000 mL ÷ 8 hr = 125 mL/hr",
    ],
  },
  {
    id: 3,
    category: "IV Drip (gtt/min)",
    stem: "Order: Infuse 500 mL Lactated Ringer's over 4 hours using macrodrip tubing with a drop factor of 15 gtt/mL. Calculate the drip rate in gtt/min (round to the nearest whole number).",
    unit: "gtt/min",
    answer: 31,
    tolerance: 0.5,
    steps: [
      "Convert hours to minutes: 4 hr × 60 = 240 min",
      "Formula: (Volume × Drop factor) ÷ Time in minutes = (500 × 15) ÷ 240",
      "7,500 ÷ 240 = 31.25 → rounds to 31 gtt/min",
    ],
  },
  {
    id: 4,
    category: "Weight-Based (Peds)",
    stem: "A child weighs 44 lb. The provider orders amoxicillin 20 mg/kg/dose PO. Available suspension is 250 mg/5 mL. How many mL should the nurse administer per dose?",
    unit: "mL",
    answer: 8,
    tolerance: 0.1,
    steps: [
      "Step 1 (Convert lb to kg): 44 lb ÷ 2.2 = 20 kg",
      "Step 2 (Find dose in mg): 20 kg × 20 mg/kg = 400 mg",
      "Step 3 (Find mL): (400 mg ÷ 250 mg) × 5 mL = 1.6 × 5 = 8 mL",
    ],
  },
  {
    id: 5,
    category: "IV Pump (mL/hr)",
    stem: "Order: Heparin 1,200 units/hr continuous IV infusion. Available bag: Heparin 25,000 units in 500 mL D5W. Set the IV pump to how many mL/hr?",
    unit: "mL/hr",
    answer: 24,
    tolerance: 0.1,
    steps: [
      "Concentration: 25,000 units ÷ 500 mL = 50 units/mL",
      "Rate: 1,200 units/hr ÷ 50 units/mL = 24 mL/hr",
    ],
  },
];

export default function DosageCalcPage() {
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState("");
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  const p = PROBLEMS[idx];
  const numeric = Number(input);
  const isRight = checked && !Number.isNaN(numeric) && Math.abs(numeric - p.answer) <= p.tolerance;

  const check = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || checked) return;
    const ok = !Number.isNaN(Number(input)) && Math.abs(Number(input) - p.answer) <= p.tolerance;
    if (ok) setScore((s) => s + 1);
    setChecked(true);
  };

  const next = () => {
    setInput("");
    setChecked(false);
    if (idx + 1 >= PROBLEMS.length) setDone(true);
    else setIdx(idx + 1);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-4">
      <div className="text-center">
        <span className="inline-block rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-700">
          🧮 Free Nursing Tool · No login required
        </span>
        <h1 className="font-display mt-3 text-3xl font-bold text-brand-950">
          Nursing Dosage Calculation Practice
        </h1>
        <p className="mt-1.5 text-sm text-[#6b4658]">
          Drill oral meds, IV pumps, gtt/min drip rates, and pediatric mg/kg dosing with step-by-step dimensional analysis.
        </p>
      </div>

      {done ? (
        <div className="card-cute rounded-3xl p-8 text-center">
          <div className="text-4xl">{score === PROBLEMS.length ? "🎉💗" : "🩺✨"}</div>
          <h2 className="font-display mt-2 text-2xl font-bold text-brand-950">
            You got {score} / {PROBLEMS.length} ({Math.round((score / PROBLEMS.length) * 100)}%)
          </h2>
          <p className="mt-1 text-sm text-[#6b4658]">
            Most nursing programs require 90–100% on med math exams. Keep drilling until every conversion feels automatic!
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => {
                setIdx(0);
                setScore(0);
                setDone(false);
              }}
              className="rounded-full border border-brand-300 bg-white px-5 py-2.5 text-sm font-bold text-brand-700 hover:bg-brand-50"
            >
              Practice again
            </button>
            <Link href="/signup" className="btn-pink rounded-full px-6 py-2.5 text-sm font-bold">
              Turn my lecture slides into NCLEX quizzes →
            </Link>
          </div>
        </div>
      ) : (
        <div className="card-cute rounded-3xl p-6">
          <div className="mb-3 flex items-center justify-between text-xs font-bold">
            <span className="rounded-full bg-lavender-100 px-3 py-0.5 text-lavender-700">{p.category}</span>
            <span className="text-[#7a5467]">Problem {idx + 1} of {PROBLEMS.length}</span>
          </div>

          <p className="text-base leading-relaxed text-brand-950">{p.stem}</p>

          <form onSubmit={check} className="mt-5 flex flex-wrap items-center gap-2">
            <label htmlFor="dosage-answer" className="sr-only">
              Your numeric answer in {p.unit}
            </label>
            <input
              id="dosage-answer"
              type="number"
              step="any"
              value={input}
              disabled={checked}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Enter number"
              className="w-40 rounded-2xl border border-brand-200 bg-white px-4 py-2.5 text-base font-bold text-brand-950 focus:border-brand-500 focus:outline-none"
            />
            <span className="text-sm font-semibold text-[#7a5467]">{p.unit}</span>
            {!checked ? (
              <button type="submit" disabled={!input.trim()} className="btn-pink ml-auto rounded-full px-6 py-2.5 text-sm font-bold disabled:opacity-40">
                Check math
              </button>
            ) : (
              <button type="button" onClick={next} className="btn-pink ml-auto rounded-full px-6 py-2.5 text-sm font-bold">
                {idx + 1 >= PROBLEMS.length ? "See score 🎉" : "Next problem →"}
              </button>
            )}
          </form>

          {checked && (
            <div className={`mt-5 rounded-2xl border p-4 text-sm ${isRight ? "border-emerald-200 bg-emerald-50/70 text-emerald-950" : "border-rose-200 bg-rose-50/70 text-rose-950"}`}>
              <div className="font-extrabold">
                {isRight ? `Correct! ${p.answer} ${p.unit} 💗` : `Not quite — the correct answer is ${p.answer} ${p.unit}`}
              </div>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs leading-relaxed">
                {p.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
