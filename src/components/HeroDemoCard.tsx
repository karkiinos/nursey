"use client";
import { useEffect, useState } from "react";

const DEMO_OPTIONS = [
  {
    text: "Take the dose right after breakfast each morning",
    correct: true,
    rationale: "Correct. Morning dosing prevents nocturia and nighttime fall risk (Slide 4).",
  },
  {
    text: "Weigh daily and report >= 2 lb gain in 24 hours",
    correct: true,
    rationale: "Correct. Rapid weight gain signals worsening fluid overload requiring HCP follow-up (Slide 4).",
  },
  {
    text: "Expect mild ringing in the ears as a harmless effect",
    correct: false,
    rationale: "Incorrect. Tinnitus signals ototoxicity and must be reported immediately (Slide 3).",
  },
  {
    text: "Rise slowly from bed to avoid dizziness and falls",
    correct: true,
    rationale: "Correct. Loop diuretics cause orthostatic hypotension from volume depletion (Slide 3).",
  },
  {
    text: "Switch to a potassium salt substitute on meals",
    correct: false,
    rationale: "Incorrect. Salt substitutes aren't recommended without HCP guidance; teach whole K+-rich foods (Slide 4).",
  },
];

// Auto-play sequence: pick 0 -> pick 0,1 -> pick 0,1,3 -> check -> show slide receipt -> reset
const FRAMES: { selected: number[]; checked: boolean; showSlide: boolean }[] = [
  { selected: [], checked: false, showSlide: false },
  { selected: [0], checked: false, showSlide: false },
  { selected: [0, 1], checked: false, showSlide: false },
  { selected: [0, 1, 3], checked: false, showSlide: false },
  { selected: [0, 1, 3], checked: true, showSlide: false },
  { selected: [0, 1, 3], checked: true, showSlide: true },
  { selected: [0, 1, 3], checked: true, showSlide: true },
];

export default function HeroDemoCard() {
  const [paused, setPaused] = useState(false);
  const [frame, setFrame] = useState(1);
  const [manualSel, setManualSel] = useState<number[]>([0, 1, 3]);
  const [manualChecked, setManualChecked] = useState(false);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => {
      setFrame((f) => (f + 1) % FRAMES.length);
    }, 1900);
    return () => clearInterval(t);
  }, [paused]);

  const current = paused
    ? { selected: manualSel, checked: manualChecked, showSlide: manualChecked }
    : FRAMES[frame];

  const handleOptionClick = (i: number) => {
    if (!paused) {
      setPaused(true);
      setManualChecked(false);
      setManualSel([i]);
      return;
    }
    if (manualChecked) return;
    setManualSel((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]));
  };

  return (
    <div className="card-cute relative overflow-hidden rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-100 pb-3 text-xs">
        <span className="truncate font-mono text-[11px] text-[#8a6578]">
          from: <strong className="text-brand-800">cardiac-pharm-week6.pdf</strong>
        </span>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-bold text-brand-700">
            SATA · Pharmacology
          </span>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="rounded-full border border-brand-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-[#7a5467] hover:bg-brand-50"
          >
            {paused ? "▶ Play" : "⏸ Paused?"}
          </button>
        </div>
      </div>

      <p className="font-display mt-3.5 text-[15px] font-semibold leading-snug text-brand-950">
        A nurse is teaching a client newly prescribed oral furosemide for heart failure. Which statements indicate understanding? Select all that apply.
      </p>

      <div className="mt-3.5 space-y-2">
        {DEMO_OPTIONS.map((o, i) => {
          const picked = current.selected.includes(i);
          let style = picked
            ? "border-brand-500 bg-brand-50"
            : "border-brand-100 bg-white hover:border-brand-300";
          if (current.checked) {
            if (o.correct) style = "border-emerald-500 bg-emerald-50/90";
            else if (picked) style = "border-rose-400 bg-rose-50";
            else style = "border-brand-100 bg-white/75 opacity-80";
          }
          return (
            <div key={i}>
              <button
                type="button"
                onClick={() => handleOptionClick(i)}
                className={`flex w-full items-start gap-2.5 rounded-2xl border px-3 py-2 text-left text-xs transition ${style}`}
              >
                <span
                  className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border text-[10px] font-bold ${
                    picked ? "border-brand-600 bg-brand-600 text-white" : "border-brand-300 bg-white"
                  }`}
                >
                  {picked ? "✓" : ""}
                </span>
                <span className="flex-1 font-medium text-brand-950">{o.text}</span>
                {current.checked && (
                  <span className="text-xs">{o.correct ? "✅" : picked ? "❌" : ""}</span>
                )}
              </button>
              {current.checked && (o.correct || picked || i === 2) && (
                <p
                  className={`mx-1 mt-1 rounded-xl px-2.5 py-1.5 text-[11px] leading-snug ${
                    o.correct ? "bg-emerald-50/70 text-emerald-950" : "bg-brand-50/80 text-[#5c394b]"
                  }`}
                >
                  {o.rationale}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        {current.showSlide ? (
          <div className="flex-1 rounded-2xl border border-brand-200 bg-brand-50/80 px-3 py-2 text-[11px] text-brand-900">
            <span className="font-bold text-brand-700">📌 Slide 4 receipt:</span> &ldquo;Take in the morning · Daily weights (report ≥ 2 lb/24 hr) · Rise slowly · Hold if K⁺ &lt; 3.5&rdquo;
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setPaused(true);
              setManualChecked((c) => !c);
            }}
            className="btn-pink w-full rounded-full py-2.5 text-xs font-bold"
          >
            {current.checked ? "All 5 rationales revealed ✨" : "Check my answers"}
          </button>
        )}
      </div>
    </div>
  );
}
