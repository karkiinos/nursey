"use client";

export type GridState = "open" | "answered" | "right" | "wrong";
const LOOK: Record<GridState, string> = {
  open: "border-line bg-white text-ink-soft",
  answered: "border-brand-300 bg-brand-200 text-ink",
  right: "border-mint-deep bg-mint text-ink",
  wrong: "border-rose-300 bg-peach text-ink",
};
const SAID: Record<GridState, string> = { open: "not answered", answered: "answered", right: "right", wrong: "wrong" };

/** Every question as a numbered square, to jump to any of them. */
export default function QuestionGrid({ states, marked = [], current, onPick }: { states: GridState[]; marked?: boolean[]; current: number; onPick: (i: number) => void }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-1.5">
      {states.map((s, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onPick(i)}
          aria-current={i === current ? "step" : undefined}
          aria-label={`Question ${i + 1}, ${SAID[s]}${marked[i] ? ", marked to check again" : ""}`}
          className={`relative h-10 rounded-xl border-[1.5px] text-sm font-extrabold transition hover:border-brand-500 ${LOOK[s]} ${i === current ? "ring-2 ring-brand-500" : ""}`}
        >
          {i + 1}
          {marked[i] && <span aria-hidden className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-amber-500" />}
        </button>
      ))}
    </div>
  );
}
