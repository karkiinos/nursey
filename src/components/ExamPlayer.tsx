"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, Timer } from "lucide-react";
import StudyBear from "./StudyBear";
import StudyDialog from "./StudyDialog";
import QuestionGrid from "./QuestionGrid";
import type { Attempt, Question } from "@/lib/db";
import { editExam, finishExam } from "@/lib/study";
import { recordStudyActivity } from "@/lib/plans";

const LETTERS = "ABCDEFGH";
const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, "0");
  return `${h ? `${h}:` : ""}${mm}:${String(s % 60).padStart(2, "0")}`;
};

/** Counts down and hands the exam in at zero. It keeps running while Nursely is closed, like a real exam. */
function Clock({ endsAt, onEnd }: { endsAt: number; onEnd: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const left = endsAt - now;
  const over = left <= 0;
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (over) onEnd();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  return (
    <span role="timer" className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border-[1.5px] px-3 py-0.5 font-extrabold tabular-nums text-ink ${left < 120_000 ? "border-rose-300 bg-peach" : "border-line bg-white"}`}>
      <Timer size={15} aria-hidden /> {clock(left)}
    </span>
  );
}

export default function ExamPlayer({ attempt, questions: all, back }: { attempt: Attempt; questions: Question[]; back: string }) {
  const questions = all.filter((q) => !q.flagged);
  const { startedAt, minutes, marked = [] } = attempt.exam!;
  const answered = (q: Question) => !!attempt.answers[q.id]?.length;
  // Coming back to an exam opens the first question she hasn't answered.
  const [idx, setIdx] = useState(() => Math.max(0, questions.findIndex((q) => !answered(q))));
  const [asking, setAsking] = useState(false);
  const id = attempt.id;

  const handIn = async () => {
    setAsking(false);
    recordStudyActivity();
    await finishExam(id);
    window.scrollTo(0, 0);
  };

  if (!questions.length) return <p className="text-center text-ink-soft">This exam has no questions.</p>;

  if (!startedAt) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="card-cute rounded-[2rem] p-6 text-center sm:p-9">
          <StudyBear reading className="mx-auto mb-4 w-32" />
          <h1 className="text-2xl text-ink">Your exam is ready</h1>
          <p className="mt-1 text-sm text-ink-soft">{attempt.title}</p>
          <ul className="mx-auto mt-5 max-w-sm space-y-2 text-left text-sm text-ink">
            <li><strong>{questions.length} questions</strong>{minutes ? <> in <strong>{minutes} minutes</strong></> : ", no time limit"}</li>
            <li>Skip around, change answers, and mark questions to check again</li>
            <li>You see your score and every &quot;why&quot; after you hand it in</li>
            <li>Blank answers count as wrong</li>
            {minutes ? <li>The clock keeps going if you leave the page</li> : null}
          </ul>
          <button
            onClick={() => editExam(id, (a) => void (a.exam!.startedAt ??= Date.now()))}
            className="btn-pink mt-6 w-full rounded-full px-6 py-3 text-sm font-bold sm:w-auto"
          >
            Begin exam
          </button>
          <div className="mt-3"><Link href={back} className="text-xs font-bold text-brand-700 hover:underline">Not now</Link></div>
        </div>
      </div>
    );
  }

  const q = questions[Math.min(idx, questions.length - 1)];
  const sel = attempt.answers[q.id] ?? [];
  const blank = questions.filter((x) => !answered(x)).length;
  const toCheck = questions.filter((x) => marked.includes(x.id)).length;
  const isMarked = marked.includes(q.id);

  const toggle = (i: number) =>
    editExam(id, (a) => {
      const had = a.answers[q.id] ?? [];
      const next = q.type === "mc" ? [i] : had.includes(i) ? had.filter((x) => x !== i) : [...had, i];
      if (next.length) a.answers[q.id] = next;
      else delete a.answers[q.id];
    });
  const mark = () =>
    editExam(id, (a) => {
      const had = a.exam!.marked ?? [];
      a.exam!.marked = had.includes(q.id) ? had.filter((x) => x !== q.id) : [...had, q.id];
    });

  return (
    <div className="mx-auto max-lg:max-w-[48rem] lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start lg:gap-6">
      <div className="min-w-0">
        <div className="mb-4 flex items-center gap-3 text-sm text-ink-soft">
          <Link href={back} className="min-w-0 truncate font-bold hover:text-ink">← {attempt.title}</Link>
          <span className="ml-auto shrink-0 whitespace-nowrap rounded-full border-[1.5px] border-line bg-white px-3 py-0.5 font-extrabold text-ink">
            Q {idx + 1} / {questions.length}
          </span>
          {minutes ? <Clock endsAt={startedAt + minutes * 60_000} onEnd={handIn} /> : null}
        </div>

        <div className="card-cute rounded-[2rem] p-5 sm:p-7">
          <div className="mb-4 flex items-center gap-2 text-xs">
            <span className="rounded-full border-[1.5px] border-line bg-brand-200 px-3 py-1 font-black tracking-wide text-ink">
              {q.type === "sata" ? "Select all that apply" : "Multiple choice"}
            </span>
            <button
              onClick={mark}
              aria-pressed={isMarked}
              className={`ml-auto inline-flex items-center gap-1.5 rounded-full border-[1.5px] px-3 py-1 font-extrabold text-ink ${isMarked ? "border-amber-500 bg-butter" : "border-line bg-white hover:bg-brand-50"}`}
            >
              <Bookmark size={14} fill={isMarked ? "currentColor" : "none"} aria-hidden /> {isMarked ? "Marked" : "Mark to check again"}
            </button>
          </div>
          <p className="text-xl font-semibold leading-relaxed tracking-tight text-ink">{q.stem}</p>
          {q.type === "sata" && !/select all/i.test(q.stem) && <p className="mt-2 text-sm font-extrabold text-brand-700">Select all that apply.</p>}
          <div className="mt-4 space-y-2.5">
            {q.options.map((o, i) => {
              const picked = sel.includes(i);
              return (
                <button
                  key={i}
                  aria-pressed={picked}
                  onClick={() => toggle(i)}
                  className={`flex w-full items-start gap-3 rounded-[1.2rem] border-[1.5px] px-4 py-3.5 text-left font-semibold text-ink transition ${picked ? "border-brand-500 bg-brand-100 shadow-sm" : "border-line bg-white hover:border-brand-300 hover:bg-brand-50/60"}`}
                >
                  <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center border-[1.5px] border-line text-xs font-black ${q.type === "sata" ? "rounded-md" : "rounded-full"} ${picked ? "bg-brand-300 text-ink" : "bg-white"}`}>
                    {q.type === "sata" ? (picked ? "✓" : "") : LETTERS[i]}
                  </span>
                  <span className="flex-1 leading-snug">{o.text}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-6 flex items-center gap-3">
            <button disabled={idx === 0} onClick={() => setIdx(idx - 1)} className="btn-soft rounded-full px-5 py-3 text-sm font-bold text-ink disabled:opacity-40">Back</button>
            {idx + 1 < questions.length ? (
              <button onClick={() => setIdx(idx + 1)} className="btn-pink ml-auto rounded-full px-6 py-3 text-sm font-extrabold">Next question</button>
            ) : (
              <button onClick={() => setAsking(true)} className="btn-pink ml-auto rounded-full px-6 py-3 text-sm font-extrabold">Hand in exam</button>
            )}
          </div>
        </div>
      </div>

      <aside className="card-cute mt-5 rounded-3xl p-4 lg:sticky lg:top-6 lg:mt-0" aria-label="All questions">
        <div className="mb-3 text-sm font-bold text-ink">
          {questions.length - blank} of {questions.length} answered{toCheck ? ` · ${toCheck} marked` : ""}
        </div>
        <QuestionGrid states={questions.map((x) => (answered(x) ? "answered" : "open"))} marked={questions.map((x) => marked.includes(x.id))} current={idx} onPick={setIdx} />
        <button onClick={() => setAsking(true)} className="btn-soft mt-4 w-full rounded-full py-2.5 text-sm font-bold text-ink">Hand in exam</button>
      </aside>

      {asking && (
        <StudyDialog label="Hand in exam" onClose={() => setAsking(false)}>
          <div className="card-cute w-full max-w-sm rounded-3xl bg-white p-6 text-center">
            <h2 className="text-xl text-ink">Hand in your exam?</h2>
            <p className="mt-2 text-sm text-ink-soft">
              {blank ? `${blank} ${blank === 1 ? "question is" : "questions are"} blank and will count as wrong.` : "You answered every question."}
              {toCheck ? ` ${toCheck} ${toCheck === 1 ? "is" : "are"} still marked to check again.` : ""}
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <button onClick={() => setAsking(false)} className="btn-soft rounded-full px-5 py-2.5 text-sm font-bold text-ink">Keep working</button>
              <button onClick={() => void handIn()} className="btn-pink rounded-full px-5 py-2.5 text-sm font-bold">Hand it in</button>
            </div>
          </div>
        </StudyDialog>
      )}
    </div>
  );
}
