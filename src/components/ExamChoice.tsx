"use client";
import type { Attempt } from "@/lib/db";

export type ExamPick = { exam: boolean; timed: boolean };
export const PRACTICE: ExamPick = { exam: false, timed: true };
/** A minute and a half a question, about what nursing exams give. */
export const examMinutes = (count: number) => Math.ceil(count * 1.5);
export const toExam = (p: ExamPick, count: number): Attempt["exam"] => (p.exam ? (p.timed ? { minutes: examMinutes(count) } : {}) : undefined);

/** Practice (answers as you go) or Exam (answers at the end). */
export default function ExamChoice({ value, onChange, count }: { value: ExamPick; onChange: (p: ExamPick) => void; count: number }) {
  const options = [
    { exam: false, title: "Practice", text: "See the answer and why after each question" },
    { exam: true, title: "Exam", text: "No answers or hints until you hand it in" },
  ];
  return (
    <div>
      <div className="mb-2 text-sm font-semibold text-brand-900">How do you want to take it?</div>
      <div className="grid grid-cols-2 gap-2">
        {options.map((o) => (
          <button
            key={o.title}
            type="button"
            aria-pressed={value.exam === o.exam}
            onClick={() => onChange({ ...value, exam: o.exam })}
            className={`rounded-2xl border px-3 py-2.5 text-left transition ${value.exam === o.exam ? "border-brand-500 bg-brand-100" : "border-brand-200 bg-white hover:bg-brand-50"}`}
          >
            <span className="block text-sm font-bold text-brand-900">{o.title}</span>
            <span className="block text-xs text-ink-soft">{o.text}</span>
          </button>
        ))}
      </div>
      {value.exam && (
        <label className="mt-2.5 flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
          <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={value.timed} onChange={(e) => onChange({ ...value, timed: e.target.checked })} />
          Time me: {examMinutes(count)} minutes for {count} questions
        </label>
      )}
    </div>
  );
}
