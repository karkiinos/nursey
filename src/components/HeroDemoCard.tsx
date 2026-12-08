"use client";
import { useEffect, useState } from "react";

const OPTIONS = [
  { text: "Give the dose with orange juice", correct: false },
  { text: "Hold the dose and notify the provider", correct: true },
  { text: "Give the dose and recheck tomorrow", correct: false },
];

// Auto-play: idle -> pick wrong -> pick right -> reveal "why" -> loop
const FRAMES: { picked: number | null; revealed: boolean }[] = [
  { picked: null, revealed: false },
  { picked: 0, revealed: false },
  { picked: 1, revealed: false },
  { picked: 1, revealed: true },
  { picked: 1, revealed: true },
];

export default function HeroDemoCard() {
  const [paused, setPaused] = useState(false);
  const [frame, setFrame] = useState(2);
  const [manualPick, setManualPick] = useState<number | null>(null);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setFrame((f) => (f + 1) % FRAMES.length), 1800);
    return () => clearInterval(t);
  }, [paused]);

  const current = paused ? { picked: manualPick, revealed: manualPick !== null } : FRAMES[frame];

  const pick = (i: number) => {
    setPaused(true);
    setManualPick(i);
  };

  return (
    <div className="relative mx-auto w-full max-w-[360px]">
      {/* floating stickers */}
      <span className="absolute -top-4 -left-5 z-10 rotate-[-10deg] rounded-full border-2 border-ink bg-butter px-3 py-1 text-xs font-black text-ink shadow-[0_3px_0_0_rgba(59,34,64,0.3)]">
        made from your slides ✿
      </span>
      <span className="absolute -right-4 bottom-24 z-10 rotate-[8deg] rounded-full border-2 border-ink bg-mint px-3 py-1 text-xs font-black text-ink shadow-[0_3px_0_0_rgba(59,34,64,0.3)]">
        every option explained
      </span>

      <div className="card-frame overflow-hidden p-4 sm:p-5">
        <div className="flex items-center justify-between px-1 text-[13px] font-extrabold text-ink-mute">
          <span>Pharm · Lecture 6</span>
          <span>Q 4 / 15</span>
        </div>

        <p className="mt-3 rounded-2xl border-2 border-brand-300 bg-white px-4 py-3 text-[15px] font-extrabold leading-snug text-ink">
          Your patient on furosemide has a potassium of 3.1 mEq/L. What should the nurse do first?
        </p>

        <div className="mt-3 space-y-2">
          {OPTIONS.map((o, i) => {
            const picked = current.picked === i;
            const showRight = current.revealed && o.correct;
            const showWrong = current.revealed && picked && !o.correct;
            const bg = showRight ? "bg-mint" : showWrong ? "bg-peach" : picked ? "bg-brand-100" : "bg-blush";
            return (
              <button
                key={o.text}
                type="button"
                onClick={() => pick(i)}
                className={`flex w-full items-start gap-3 rounded-2xl px-3.5 py-3 text-left text-sm font-semibold text-ink transition ${bg} hover:brightness-[0.98]`}
              >
                <span
                  className={`mt-0.5 grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] border-2 border-ink text-[11px] font-black ${
                    showRight ? "bg-mint-deep text-white" : picked ? "bg-ink text-white" : "bg-white"
                  }`}
                >
                  {showRight || picked ? "✓" : ""}
                </span>
                <span className="flex-1 leading-snug">{o.text}</span>
              </button>
            );
          })}
        </div>

        <div
          className={`mt-3 rounded-2xl bg-lilac px-4 py-3 text-[13px] leading-relaxed text-ink transition-all duration-300 ${
            current.revealed ? "opacity-100" : "opacity-40 blur-[1.5px]"
          }`}
        >
          <strong className="font-black">Why:</strong> furosemide causes potassium loss, and 3.1 is below normal (3.5–5.0).
          Giving it could drop potassium further. <span className="tag">Slide 12</span>
        </div>

        <button
          type="button"
          onClick={() => {
            setPaused((p) => !p);
            setManualPick(null);
          }}
          className="mx-auto mt-3 block text-[11px] font-bold text-ink-mute underline decoration-dotted underline-offset-2 hover:text-ink"
        >
          {paused ? "▶ play demo" : "tap an answer to try it"}
        </button>
      </div>
    </div>
  );
}
