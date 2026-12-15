"use client";
import { useEffect, useState } from "react";
import { StudyToy, type ToyName } from "./StudyArt";

/** A loading message, optionally with a little picture that pops up beside it. */
export type LoadingMessage = string | { toy: ToyName; text: string };

/**
 * A progress bar for AI work whose length we can only estimate. It eases
 * toward ~95% (about 80% at the estimate) and never claims 100% until the
 * work is really done, so it never looks frozen and never lies.
 */
export function EstimatedProgress({
  startedAt,
  estimateMs,
  messages,
  title,
  compact = false,
}: {
  startedAt: number;
  estimateMs: number;
  messages: LoadingMessage[];
  title?: string;
  compact?: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 400);
    return () => clearInterval(t);
  }, []);
  const elapsed = Math.max(0, now - startedAt);
  const pct = Math.min(95, 95 * (1 - Math.exp((-1.7 * elapsed) / estimateMs)));
  const current = messages[Math.floor(elapsed / (typeof messages[0] === "string" ? 7000 : 4000)) % messages.length];
  const msg = typeof current === "string" ? current : current.text;
  const toy = typeof current === "string" ? null : current.toy;
  const secs = Math.floor(elapsed / 1000);
  const left = Math.max(0, Math.round((estimateMs - elapsed) / 1000));

  return (
    <div className={compact ? "" : "text-center"} role="status" aria-live="polite">
      {title && <div className="mb-3 font-display text-xl font-semibold text-ink">{title}</div>}
      {toy && (
        <div key={msg} className={`pop-in mb-4 flex items-center gap-3 rounded-3xl bg-brand-50 text-left font-bold text-ink ${compact ? "px-3 py-2 text-sm" : "mx-auto w-fit py-3 pl-3 pr-6"}`}>
          <StudyToy name={toy} size={compact ? 44 : 68} />
          {msg}
        </div>
      )}
      <div className="h-5 overflow-hidden rounded-full border-[1.5px] border-line bg-white" aria-hidden>
        <div className="progress-fill h-full rounded-full transition-[width] duration-500 ease-out" style={{ width: `${Math.max(6, pct)}%` }} />
      </div>
      <div className={`mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm ${compact ? "" : "justify-center"}`}>
        {!toy && <span key={msg} className="fade-in font-bold text-ink">{msg}</span>}
        <span className="text-xs font-semibold text-ink-mute">
          {secs}s{left > 5 ? ` · about ${left >= 60 ? `${Math.round(left / 60)} min` : `${left}s`} left` : " · almost there"}
        </span>
      </div>
    </div>
  );
}

/** Step-by-step progress for the upload pipeline. */
export function StepProgress({ steps, current, stepStartedAt, estimatesMs }: { steps: string[]; current: number; stepStartedAt: number; estimatesMs: number[] }) {
  return (
    <div className="space-y-4">
      <ol className="flex flex-wrap justify-center gap-2">
        {steps.map((s, i) => (
          <li
            key={s}
            className={`flex items-center gap-1.5 rounded-full border-[1.5px] px-3 py-1 text-xs font-extrabold ${
              i < current ? "border-brand-500 bg-mint text-ink" : i === current ? "border-brand-500 bg-brand-200 text-ink" : "border-line bg-white text-ink-mute"
            }`}
          >
            <span>{i < current ? "✓" : i === current ? <span className="bounce-dot inline-block">●</span> : i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      <EstimatedProgress
        startedAt={stepStartedAt}
        estimateMs={estimatesMs[current] ?? 60000}
        messages={STEP_MESSAGES[current] ?? STEP_MESSAGES[0]}
      />
    </div>
  );
}

const STEP_MESSAGES: LoadingMessage[][] = [
  [
    { toy: "upload", text: "Opening your lecture…" },
    { toy: "notes", text: "Reading every slide…" },
    { toy: "books", text: "Reading tables and diagrams…" },
    { toy: "target", text: "Looking for what your professor emphasized…" },
  ],
  [
    { toy: "notes", text: "Creating your study guide…" },
    { toy: "target", text: "Pulling out the high-yield facts…" },
    { toy: "books", text: "Sorting expected findings from red flags…" },
    { toy: "notes", text: "Writing memory hooks…" },
  ],
  [
    { toy: "cards", text: "Making your flashcards…" },
    { toy: "quiz", text: "Writing NCLEX-style questions…" },
    { toy: "target", text: "Thinking up tricky wrong answers…" },
    { toy: "notes", text: "Explaining every answer choice…" },
    { toy: "books", text: "Double-checking answers against your slides…" },
  ],
];
export const FINISHING_MESSAGES = STEP_MESSAGES[2];

export const QUIZ_MESSAGES = [
  "Picking facts from your slides…",
  "Writing clinical scenarios…",
  "Building tempting wrong answers…",
  "Writing a rationale for every option…",
  "Checking each answer against your slides…",
  "Shuffling the answer choices…",
];
