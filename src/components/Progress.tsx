"use client";
import { useEffect, useState } from "react";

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
  messages: string[];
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
  const msg = messages[Math.floor(elapsed / 7000) % messages.length];
  const secs = Math.floor(elapsed / 1000);
  const left = Math.max(0, Math.round((estimateMs - elapsed) / 1000));

  return (
    <div className={compact ? "" : "text-center"} role="status" aria-live="polite">
      {title && <div className="mb-3 font-display text-xl font-semibold text-ink">{title}</div>}
      <div className="h-5 overflow-hidden rounded-full border-[1.5px] border-line bg-white" aria-hidden>
        <div className="progress-fill h-full rounded-full transition-[width] duration-500 ease-out" style={{ width: `${Math.max(6, pct)}%` }} />
      </div>
      <div className={`mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm ${compact ? "" : "justify-center"}`}>
        <span key={msg} className="fade-in font-bold text-ink">{msg}</span>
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

const STEP_MESSAGES = [
  ["Reading every slide…", "Reading tables and diagrams…", "Catching what your professor emphasized…"],
  ["Pulling out the high-yield facts…", "Building expected vs. red-flag findings…", "Writing memory hooks…", "Checking every point against your slides…"],
  ["Writing NCLEX-style questions…", "Writing a rationale for every option…", "Making flashcards from your slides…", "Double-checking answers against your slides…"],
];

export const QUIZ_MESSAGES = [
  "Picking facts from your slides…",
  "Writing clinical scenarios…",
  "Building tempting wrong answers…",
  "Writing a rationale for every option…",
  "Checking each answer against your slides…",
  "Shuffling the answer choices…",
];
