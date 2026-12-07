"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { decodeSharedQuiz, type SharedQuizPayload } from "@/lib/share";
import { CJMM_LABEL } from "@/lib/schemas";
import { courseBadgeClass, PRICING, useStudentProfile } from "@/lib/plans";

const LETTERS = "ABCDEFGH";

export default function SharedQuizPage() {
  const { profile, isPro, update } = useStudentProfile();
  const [quiz, setQuiz] = useState<SharedQuizPayload | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [sel, setSel] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const hash = window.location.hash;
    const match = hash.match(/q=([^&]+)/);
    if (!match) {
      setInvalid(true);
      return;
    }
    const decoded = decodeSharedQuiz(match[1]);
    if (!decoded) setInvalid(true);
    else setQuiz(decoded);
  }, []);

  if (invalid) {
    return (
      <div className="card-cute mx-auto max-w-lg rounded-3xl p-8 text-center">
        <div className="text-3xl">🩺</div>
        <h1 className="mt-2 text-xl font-extrabold text-brand-900">Shared quiz link not found</h1>
        <p className="mt-1 text-sm text-[#6b4658]">
          Ask your classmate to copy a fresh Nursey share link from their quiz results page.
        </p>
        <Link href="/" className="btn-pink mt-5 inline-block rounded-full px-5 py-2.5 text-sm font-bold">
          Go to Nursey
        </Link>
      </div>
    );
  }

  if (!quiz) return null;

  const limitHit = !isPro && profile.sharedQuizzesTaken >= PRICING.free.limits.maxSharedQuizzes;

  if (!started) {
    return (
      <div className="card-cute mx-auto max-w-xl rounded-3xl p-7 text-center">
        <span className={`inline-block rounded-full border px-3 py-0.5 text-xs font-semibold ${courseBadgeClass(quiz.course)}`}>
          {quiz.course}
        </span>
        <h1 className="mt-3 text-2xl font-extrabold text-brand-900">{quiz.title}</h1>
        <p className="mt-1 text-sm text-[#6b4658]">
          Shared by <strong>{quiz.authorName}</strong> · {quiz.questions.length} NCLEX-style questions · Your score stays private!
        </p>
        {limitHit ? (
          <div className="mt-6 rounded-2xl bg-brand-50 p-4 text-sm text-brand-900">
            <p className="font-bold">You&apos;ve completed all 3 free shared classmate quizzes!</p>
            <p className="mt-1 text-xs text-[#6b4658]">Upgrade to Future RN Pro for unlimited shared quizzes &amp; your own unlimited lectures.</p>
            <Link href="/pricing" className="btn-pink mt-3 inline-block rounded-full px-5 py-2 text-sm font-bold">
              See Pro plans ✨
            </Link>
          </div>
        ) : (
          <button
            onClick={() => {
              if (!isPro) update({ sharedQuizzesTaken: profile.sharedQuizzesTaken + 1 });
              setStarted(true);
            }}
            className="btn-pink mt-6 rounded-full px-7 py-3 text-sm font-bold"
          >
            Start classmate quiz →
          </button>
        )}
      </div>
    );
  }

  if (done) {
    const pct = Math.round((score / quiz.questions.length) * 100);
    return (
      <div className="card-cute mx-auto max-w-xl rounded-3xl p-8 text-center">
        <div className="text-4xl">{pct >= 80 ? "🎉" : "💗"}</div>
        <div className="mt-2 text-sm text-[#7a5467]">{quiz.title}</div>
        <div className="mt-1 text-5xl font-extrabold text-brand-700">{pct}%</div>
        <p className="mt-1 text-sm text-[#6b4658]">
          {score} of {quiz.questions.length} correct · Only visible to you
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              setIdx(0);
              setSel([]);
              setChecked(false);
              setScore(0);
              setDone(false);
            }}
            className="rounded-full border border-brand-300 bg-white px-5 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50"
          >
            Retake quiz
          </button>
          <Link href="/upload" className="btn-pink rounded-full px-5 py-2 text-sm font-bold">
            Turn MY slides into a quiz (Free) ✨
          </Link>
        </div>
      </div>
    );
  }

  const q = quiz.questions[idx];
  const toggle = (i: number) => {
    if (checked) return;
    if (q.type === "mc") setSel([i]);
    else setSel(sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i]);
  };

  const rightIndices = q.options.map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0);
  const isRight = rightIndices.length === sel.length && rightIndices.every((i) => sel.includes(i));

  const check = () => {
    if (isRight) setScore((s) => s + 1);
    setChecked(true);
  };

  const next = () => {
    setChecked(false);
    setSel([]);
    if (idx + 1 >= quiz.questions.length) setDone(true);
    else setIdx(idx + 1);
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 flex items-center justify-between text-xs font-semibold text-[#7a5467]">
        <span>Shared cohort quiz · {quiz.title}</span>
        <span>{idx + 1} / {quiz.questions.length}</span>
      </div>
      <div className="mb-4 h-2 overflow-hidden rounded-full bg-brand-100">
        <div className="h-full bg-gradient-to-r from-brand-400 to-brand-600 transition-all" style={{ width: `${((idx + (checked ? 1 : 0)) / quiz.questions.length) * 100}%` }} />
      </div>

      <div className="card-cute rounded-3xl p-5 sm:p-6">
        <div className="mb-3 flex flex-wrap gap-1.5 text-xs">
          <span className="rounded-full bg-brand-100 px-2.5 py-0.5 font-bold text-brand-700">
            {q.type === "sata" ? "SELECT ALL THAT APPLY" : "MULTIPLE CHOICE"}
          </span>
          <span className="rounded-full bg-lavender-100 px-2.5 py-0.5 font-medium text-lavender-700">{q.topic}</span>
        </div>
        <p className="text-[1.05rem] leading-relaxed text-[#2d1b24]">{q.stem}</p>

        <div className="mt-4 space-y-2">
          {q.options.map((o, i) => {
            const picked = sel.includes(i);
            let style = picked ? "border-brand-500 bg-brand-50" : "border-brand-100 hover:border-brand-300";
            if (checked) {
              if (o.correct) style = "border-emerald-500 bg-emerald-50";
              else if (picked) style = "border-red-400 bg-red-50";
              else style = "border-brand-100 opacity-75";
            }
            return (
              <div key={i}>
                <button onClick={() => toggle(i)} className={`flex w-full items-start gap-3 rounded-2xl border px-3.5 py-3 text-left transition ${style}`}>
                  <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center border text-xs font-bold ${q.type === "sata" ? "rounded-md" : "rounded-full"} ${picked ? "border-brand-600 bg-brand-600 text-white" : "border-brand-300 text-brand-700"}`}>
                    {q.type === "sata" ? (picked ? "✓" : "") : LETTERS[i]}
                  </span>
                  <span className="flex-1 text-sm sm:text-base">{o.text}</span>
                  {checked && <span>{o.correct ? "✅" : picked ? "❌" : ""}</span>}
                </button>
                {checked && (
                  <p className={`mx-1 mt-1 mb-2 rounded-xl px-3 py-2 text-sm leading-relaxed ${o.correct ? "bg-emerald-50/70 text-emerald-950" : "bg-brand-50/60 text-[#5c394b]"}`}>
                    {o.rationale}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {checked && (
          <div className="mt-4 space-y-1.5 rounded-2xl bg-brand-50/80 p-4 text-sm">
            <div className={`font-bold ${isRight ? "text-emerald-700" : "text-rose-600"}`}>{isRight ? "Correct! Great clinical judgment 💗" : "Not quite — read the rationales above!"}</div>
            <p><span className="font-semibold">Nursing concept:</span> {q.concept}</p>
            <p><span className="font-semibold">Test-taking tip:</span> {q.tip}</p>
            <div className="flex flex-wrap gap-1.5 pt-1 text-xs text-[#7a5467]">
              <span className="rounded-full bg-white px-2 py-0.5">{q.client_need}</span>
              <span className="rounded-full bg-lavender-100 px-2 py-0.5 text-lavender-700">{CJMM_LABEL[q.cjmm_step]}</span>
            </div>
          </div>
        )}

        <div className="mt-5 flex justify-end">
          {!checked ? (
            <button disabled={!sel.length} onClick={check} className="btn-pink rounded-xl px-5 py-2.5 text-sm font-bold disabled:opacity-40">
              Check answer
            </button>
          ) : (
            <button onClick={next} className="btn-pink rounded-xl px-5 py-2.5 text-sm font-bold">
              {idx + 1 >= quiz.questions.length ? "See score" : "Next question →"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
