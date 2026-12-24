"use client";
import StudyBear from "@/components/StudyBear";
import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db, uid, type Attempt, type Question } from "@/lib/db";
import { buildQuiz, isBuildingQuiz, isCorrect, startMissed } from "@/lib/study";
import { CJMM_LABEL } from "@/lib/labels";
import { recordStudyActivity, useStudentProfile } from "@/lib/plans";
import { encodeSharedQuiz } from "@/lib/share";
import ExamPlayer from "@/components/ExamPlayer";
import QuestionGrid from "@/components/QuestionGrid";
import HighYieldBadge from "@/components/HighYieldBadge";
import { Cited, SlidePicture, SourceProvider } from "@/components/Source";
import UpgradeModal from "@/components/UpgradeModal";
import { Highlightable, QuizNotes } from "@/components/StudyNotes";
import QuestionTutor from "@/components/QuestionTutor";
import { EstimatedProgress, QUIZ_MESSAGES } from "@/components/Progress";

const LETTERS = "ABCDEFGH";
/** About how long the first few questions take to write and check. */
const FIRST_QUESTIONS_MS = 60_000;

export default function QuizPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <SourceProvider>
      <Quiz id={use(params).id} />
    </SourceProvider>
  );
}

function Quiz({ id }: { id: string }) {
  const router = useRouter();
  const attempt = useLiveQuery(() => db.attempts.get(id), [id]);
  const questions = useLiveQuery(async () => {
    const a = await db.attempts.get(id);
    if (!a) return [];
    return (await db.questions.bulkGet(a.questionIds)).filter((q): q is Question => !!q);
  }, [id]);
  const [idx, setIdx] = useState(0);
  const [sel, setSel] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const [showReview, setShowReview] = useState(false);

  // Resume where she left off.
  useEffect(() => {
    // An exam (ExamPlayer) looks after its own place, and only ends when it is handed in.
    if (attempt && !attempt.exam && questions && idx === 0 && !checked) {
      const firstOpen = questions.findIndex((q) => !(q.id in attempt.answers));
      if (firstOpen > 0) setIdx(firstOpen);
      // Everything so far is answered and more are coming: wait for the next one.
      if (firstOpen === -1 && questions.length && attempt.build) setIdx(questions.length);
      // Every question checked but she left before "See results": finish it and show the results.
      if (firstOpen === -1 && questions.length && !attempt.build && !attempt.finishedAt) {
        void db.attempts.update(attempt.id, { finishedAt: Date.now() });
        setShowReview(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt?.id, questions?.length]);

  // The quiz page opens with the first questions while the rest are written. If the writing isn't running
  // anywhere (e.g. the page was refreshed), pick it back up.
  const buildError = attempt?.build?.error;
  const building = !!attempt?.build;
  useEffect(() => {
    if (building && !buildError && !isBuildingQuiz(id)) void buildQuiz(id);
  }, [id, building, buildError]);

  // She was waiting for one more question, but the quiz turned out complete: show the results.
  const waiting = !!questions?.length && idx >= questions.length;
  const finished = !!attempt?.finishedAt;
  const exam = !!attempt?.exam;
  useEffect(() => {
    if (exam || !waiting || building || finished) return;
    void db.attempts.update(id, { finishedAt: Date.now() });
    setShowReview(true);
  }, [id, exam, waiting, building, finished]);

  if (!attempt || !questions) return null;
  if (exam && !finished) {
    // Every question is written before the exam opens, so the clock and the question count are right from the start.
    if (attempt.build) return <BuildingQuiz attempt={attempt} onFinish={questions.length ? () => void db.attempts.update(id, { build: undefined }) : undefined} />;
    return <ExamPlayer attempt={attempt} questions={questions} back={attempt.folderId ? `/folder/${attempt.folderId}` : attempt.kind === "review" ? "/review" : `/lecture/${attempt.lectureIds[0]}?tab=quiz`} />;
  }
  if (attempt.build && !attempt.finishedAt && idx >= questions.length) {
    return <BuildingQuiz attempt={attempt} onFinish={questions.length ? () => void db.attempts.update(id, { finishedAt: Date.now(), build: undefined }) : undefined} />;
  }
  const done = !!attempt.finishedAt;
  if (done || showReview) return <Results attemptId={id} questions={questions} onRetakeMissed={async () => router.push(`/quiz/${await startMissed(attempt.lectureIds, id, attempt.folderId)}`)} />;

  const q = questions[idx];
  if (!q) return waiting ? null : <p className="text-center text-ink-soft">This quiz has no questions.</p>;
  const total = attempt.build ? Math.max(attempt.build.count, questions.length) : questions.length;

  const toggle = (i: number) => {
    if (checked) return;
    if (q.type === "mc") setSel([i]);
    else setSel(sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i]);
  };

  const check = async () => {
    const ok = isCorrect(q, sel);
    await db.attempts.update(id, { answers: { ...attempt.answers, [q.id]: sel }, correct: { ...attempt.correct, [q.id]: ok } });
    recordStudyActivity();
    setChecked(true);
  };

  const next = async () => {
    setChecked(false);
    setSel([]);
    if (idx + 1 >= questions.length && !attempt.build) {
      await db.attempts.update(id, { finishedAt: Date.now() });
      setShowReview(true);
    } else setIdx(idx + 1);
  };

  const flag = async () => {
    if (!confirm("Remove this question? It won't show up again.")) return;
    await db.questions.update(q.id, { flagged: true });
    await next();
  };

  const right = isCorrect(q, sel);

  return (
    <div className="mx-auto pb-20 max-lg:max-w-[48rem] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(19rem,25%)] lg:items-start lg:gap-6 lg:pb-0">
      <div className="min-w-0">
      <div className="mb-3 flex items-center gap-3 text-sm text-ink-soft">
        <Link href={attempt.folderId ? `/folder/${attempt.folderId}` : `/lecture/${q.lectureId}`} className="font-bold hover:text-ink">
          ← {attempt.title}
        </Link>
        <span className="ml-auto shrink-0 whitespace-nowrap rounded-full border-[1.5px] border-line bg-white px-3 py-0.5 font-extrabold text-ink">
          Q {idx + 1} / {total}
        </span>
      </div>
      <div className="mb-6 h-2 overflow-hidden rounded-full bg-white">
        <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${((idx + (checked ? 1 : 0)) / total) * 100}%` }} />
      </div>

      <Highlightable lectureId={q.lectureId} from="Quiz">
      <div className="card-cute rounded-[2rem] p-5 sm:p-7">
        <div className="mb-4 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border-[1.5px] border-line bg-brand-200 px-3 py-1 font-black tracking-wide text-ink">
            {q.type === "sata" ? "Select all that apply" : "Multiple choice"}
          </span>
          <span className="rounded-full border-[1.5px] border-line bg-lilac px-3 py-1 font-extrabold text-ink">{q.topic}</span>
          <HighYieldBadge question={q} />
        </div>
        <p className="text-xl font-semibold leading-relaxed tracking-tight text-ink">{q.stem}</p>
        {q.type === "sata" && !/select all/i.test(q.stem) && <p className="mt-2 text-sm font-extrabold text-brand-700">Select all that apply.</p>}

        <div className="mt-4 space-y-2.5">
          {q.options.map((o, i) => {
            const picked = sel.includes(i);
            let style = picked
              ? "border-brand-500 bg-brand-100 shadow-sm"
              : "border-line bg-white hover:border-brand-300 hover:bg-brand-50/60";
            if (checked) {
              if (o.correct) style = "border-mint-deep bg-mint";
              else if (picked) style = "border-rose-300 bg-peach";
              else style = "border-line bg-white opacity-70";
            }
            return (
              <div key={i}>
                <button aria-pressed={picked} onClick={() => toggle(i)} className={`flex w-full items-start gap-3 rounded-[1.2rem] border-[1.5px] px-4 py-3.5 text-left font-semibold text-ink transition ${style}`}>
                  <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center border-[1.5px] border-line text-xs font-black ${q.type === "sata" ? "rounded-md" : "rounded-full"} ${checked && o.correct ? "bg-mint-deep text-white" : picked ? "bg-ink text-white" : "bg-white text-ink"}`}>
                    {q.type === "sata" ? (picked || (checked && o.correct) ? "✓" : "") : LETTERS[i]}
                  </span>
                  <span className="flex-1 leading-snug">{o.text}</span>
                  {checked && <span className="text-sm">{o.correct ? "✅" : picked ? "❌" : ""}</span>}
                </button>
                {checked && (
                  <p className={`mx-2 mt-1.5 mb-2 rounded-2xl px-4 py-2.5 text-sm leading-relaxed text-ink ${o.correct ? "bg-mint/60" : "bg-lilac/70"}`}>
                    <strong className="font-black">Why: </strong>
                    <Cited text={o.rationale} lectureId={q.lectureId} />
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {checked && (
          <div className="mt-5 space-y-2 rounded-[1.4rem] border-[1.5px] border-line bg-lilac p-5 text-sm text-ink">
            <div className={`font-display text-lg font-extrabold ${right ? "text-mint-deep" : "text-brand-700"}`}>
              {right ? "Correct! Great clinical judgment 💗" : "Not quite — read each “why” above!"}
            </div>
            {q.lecture_fact && (
              <p className="rounded-2xl bg-white px-3 py-2">
                <span className="font-black">📌 From your lecture:</span> <Cited text={q.lecture_fact} lectureId={q.lectureId} />
              </p>
            )}
            <SlidePicture lectureId={q.lectureId} source={q.source} />
            <p><span className="font-black">Nursing concept:</span> {q.concept}</p>
            <p><span className="font-black">Test-taking tip:</span> {q.tip}</p>
            <p className="flex flex-wrap gap-1.5 pt-1 text-xs font-bold text-ink-soft">
              <span className="rounded-full bg-white px-2.5 py-0.5">From: <Cited text={q.source} lectureId={q.lectureId} /></span>
              <span className="rounded-full bg-white px-2.5 py-0.5">{q.client_need}</span>
              <span className="rounded-full bg-butter px-2.5 py-0.5 text-ink">CJMM: {CJMM_LABEL[q.cjmm_step]}</span>
              <span className="rounded-full bg-white px-2.5 py-0.5 capitalize">{q.level}</span>
            </p>
          </div>
        )}

        <div className="mt-6 flex items-center gap-3">
          <button onClick={flag} className="text-xs font-bold text-ink-mute hover:text-brand-700">⚑ Bad question</button>
          <div className="ml-auto">
            {!checked ? (
              <button disabled={!sel.length} onClick={check} className="btn-pink rounded-full px-6 py-3 text-sm font-extrabold disabled:opacity-40">
                Check answer
              </button>
            ) : (
              <button onClick={next} className="btn-pink rounded-full px-6 py-3 text-sm font-extrabold">
                {idx + 1 >= total ? "See results 🎉" : "Next question →"}
              </button>
            )}
          </div>
        </div>
      </div>
      </Highlightable>
      <QuizNotes key={q.lectureId} lectureId={q.lectureId} />
      </div>
      <QuestionTutor key={q.id} question={q} picked={checked ? sel : null} since={attempt.startedAt} />
    </div>
  );
}

/** Shown while there is no question to answer yet: before the first ones, or if she catches up with the writer. */
function BuildingQuiz({ attempt, onFinish }: { attempt: Attempt; onFinish?: () => void }) {
  const build = attempt.build!;
  const lectureId = attempt.lectureIds[0];
  const ready = attempt.questionIds.length;
  const exam = !!attempt.exam;
  const what = exam ? "exam" : "quiz";
  const back = attempt.folderId ? `/folder/${attempt.folderId}` : build.lectures ? "/review" : `/lecture/${lectureId}?tab=quiz`;
  const [waitingSince] = useState(() => Date.now());

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 text-sm text-ink-soft">
        <Link href={back} className="font-bold hover:text-ink">
          ← {attempt.title}
        </Link>
      </div>
      <div className="card-cute rounded-[2rem] p-6 sm:p-9">
        {build.error ? (
          <div className="text-center">
            <div className="text-4xl">😿</div>
            <h1 className="mt-2 text-2xl text-ink">{ready ? `The rest of the ${what} hit a snag` : `The ${what} hit a snag`}</h1>
            <p className="mt-2 rounded-2xl bg-peach px-4 py-3 text-sm text-ink">{build.error}</p>
            <div className="mt-5 flex justify-center gap-3">
              <button onClick={() => void buildQuiz(attempt.id)} className="btn-pink rounded-full px-5 py-2.5 text-sm">
                Try again
              </button>
              {onFinish ? (
                <button onClick={onFinish} className="btn-soft rounded-full px-5 py-2.5 text-sm">
                  {exam ? `Take it with ${ready} questions` : "See my results"}
                </button>
              ) : (
                <Link href={back} className="btn-soft rounded-full px-5 py-2.5 text-sm">
                  Go back
                </Link>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="mb-6 text-center">
              <StudyBear reading className="mx-auto mb-4 w-32" />
              <h1 className="mt-2 text-2xl text-ink">{ready && !exam ? "You're fast! More questions are coming" : `Writing your ${build.count}-question ${exam ? "exam" : build.lectures ? "exam review" : "quiz"}`}</h1>
              <p className="mt-1 text-sm text-ink-soft">
                {exam ? (
                  "It opens when every question is ready, so the clock is fair. You can use the rest of Nursely while you wait. We'll tell you when you can start."
                ) : ready ? (
                  "The next ones are being checked against your slides. They open here by themselves."
                ) : (
                  <>
                    The first questions open here as soon as they&apos;re ready. You can use the rest of Nursely while you wait. We&apos;ll tell you
                    when you can start.
                  </>
                )}
              </p>
            </div>
            <EstimatedProgress startedAt={ready && !exam ? waitingSince : attempt.startedAt} estimateMs={exam ? Math.max(FIRST_QUESTIONS_MS, build.count * 6_000) : FIRST_QUESTIONS_MS} messages={QUIZ_MESSAGES} />
          </>
        )}
      </div>
    </div>
  );
}

function Results({ attemptId, questions, onRetakeMissed }: { attemptId: string; questions: Question[]; onRetakeMissed: () => Promise<void> }) {
  const { profile, isPro } = useStudentProfile();
  const attempt = useLiveQuery(() => db.attempts.get(attemptId), [attemptId]);
  const [copiedUrl, setCopiedUrl] = useState("");
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [missedError, setMissedError] = useState("");
  const retakeMissed = async () => {
    setMissedError("");
    try {
      await onRetakeMissed();
    } catch {
      // e.g. every missed question was removed with "Bad question".
      setMissedError("There's nothing left to review: the questions you missed were removed. Try a new quiz instead!");
    }
  };

  const byTopic = useMemo(() => {
    const m = new Map<string, { n: number; r: number }>();
    for (const q of questions) {
      if (!attempt || !(q.id in attempt.correct)) continue;
      const t = m.get(q.topic) || { n: 0, r: 0 };
      t.n++;
      if (attempt.correct[q.id]) t.r++;
      m.set(q.topic, t);
    }
    return [...m.entries()].sort((a, b) => a[1].r / a[1].n - b[1].r / b[1].n);
  }, [attempt, questions]);
  const [open, setOpen] = useState<string | null>(null);
  if (!attempt) return null;
  const answered = questions.filter((q) => q.id in attempt.correct);
  const right = answered.filter((q) => attempt.correct[q.id]).length;
  const missed = answered.length - right;
  const pct = answered.length ? Math.round((right / answered.length) * 100) : 0;

  const shareQuiz = async () => {
    if (!isPro) {
      setUpgradeOpen(true);
      return;
    }
    const lec = attempt.lectureIds[0] ? await db.lectures.get(attempt.lectureIds[0]) : undefined;
    const encoded = encodeSharedQuiz({
      title: attempt.title,
      course: lec?.course || "Nursing",
      authorName: profile.name || "A Nursing Classmate",
      createdAt: Date.now(),
      questions: questions.slice(0, 15).map((q) => ({
        type: q.type,
        stem: q.stem,
        options: q.options,
        topic: q.topic,
        concept: q.concept,
        tip: q.tip,
        source: q.source,
        client_need: q.client_need,
        cjmm_step: q.cjmm_step,
        level: q.level,
      })),
    });
    const url = `${window.location.origin}/share#q=${encoded}`;
    await db.sharedQuizzes.add({
      id: uid(),
      title: attempt.title,
      course: lec?.course || "Nursing",
      questionCount: Math.min(15, questions.length),
      url,
      createdAt: Date.now(),
    });
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard may be unavailable; display link below.
    }
    setCopiedUrl(url);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="card-cute rounded-3xl p-7 text-center">
        <StudyBear className="mx-auto mb-4 w-32" />
        <div className="mt-1 text-sm text-ink-soft">{attempt.title}</div>
        <div className="mt-1 text-5xl font-extrabold text-brand-700">{pct}%</div>
        <div className="mt-1 text-sm text-ink-soft">{right} of {answered.length} correct{attempt.exam?.startedAt && attempt.finishedAt ? ` · ${Math.max(1, Math.round((attempt.finishedAt - attempt.exam.startedAt) / 60_000))} min` : ""}</div>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {missed > 0 && (
            <button onClick={() => void retakeMissed()} className="btn-pink rounded-2xl px-4 py-2 text-sm font-bold">
              Review {missed} missed question{missed > 1 ? "s" : ""}
            </button>
          )}
          {attempt.folderId && (
            <Link href={`/folder/${attempt.folderId}`} className="rounded-2xl btn-soft px-4 py-2 text-sm font-bold text-ink">
              New class quiz
            </Link>
          )}
          {attempt.lectureIds.length === 1 && !attempt.folderId && (
            <Link href={`/lecture/${attempt.lectureIds[0]}?tab=quiz`} className="rounded-2xl btn-soft px-4 py-2 text-sm font-bold text-ink">
              New quiz
            </Link>
          )}
          <button
            onClick={shareQuiz}
            className="rounded-2xl border border-lavender-200 bg-lavender-50 px-4 py-2 text-sm font-bold text-lavender-700 hover:bg-lavender-100"
          >
            {isPro ? "👯‍♀️ Share with classmates" : "🔒 Share quiz (Pro)"}
          </button>
        </div>
        {missedError && <p role="alert" className="mt-3 text-sm font-semibold text-rose-600">{missedError}</p>}

        {copiedUrl && (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-left text-xs text-emerald-900">
            <div className="font-bold">💗 Share link copied! Send it to your nursing study group (your score stays private):</div>
            <div className="mt-1 flex items-center gap-2">
              <input readOnly value={copiedUrl} className="flex-1 rounded-lg border border-emerald-200 bg-white px-2 py-1 text-[11px]" />
              <Link href={copiedUrl.replace(window.location.origin, "")} className="font-bold text-emerald-700 underline">
                Open ↗
              </Link>
            </div>
          </div>
        )}
      </div>

      {byTopic.length > 1 && (
        <div className="card-cute rounded-3xl p-5">
          <h3 className="mb-3 font-bold text-brand-900">Mastery by topic</h3>
          <div className="space-y-2">
            {byTopic.map(([t, s]) => (
              <div key={t} className="flex items-center gap-3 text-sm">
                <span className="w-1/2 truncate font-medium text-brand-900">{t}</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-brand-100">
                  <div className={`h-full rounded-full ${s.r / s.n >= 0.75 ? "bg-emerald-500" : s.r / s.n >= 0.5 ? "bg-amber-400" : "bg-rose-400"}`} style={{ width: `${(s.r / s.n) * 100}%` }} />
                </div>
                <span className="w-12 text-right text-xs font-bold text-ink-soft">{s.r}/{s.n}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {attempt.exam && (
        <div className="card-cute rounded-3xl p-5">
          <h3 className="mb-1 font-bold text-brand-900">Your exam</h3>
          <p className="mb-3 text-xs text-ink-soft">Green is right, orange is wrong or blank. Tap one to see why.</p>
          <QuestionGrid
            states={answered.map((q) => (attempt.correct[q.id] ? "right" : "wrong"))}
            marked={answered.map((q) => !!attempt.exam?.marked?.includes(q.id))}
            current={answered.findIndex((q) => q.id === open)}
            onPick={(i) => {
              setOpen(answered[i].id);
              requestAnimationFrame(() => document.getElementById(`answer-${answered[i].id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
            }}
          />
        </div>
      )}

      <div className="space-y-2">
        {answered.map((q, n) => {
          const ok = attempt.correct[q.id];
          const picked = attempt.answers[q.id] || [];
          return (
            <div key={q.id} id={`answer-${q.id}`} className="card-cute scroll-mt-4 rounded-2xl">
              <button onClick={() => setOpen(open === q.id ? null : q.id)} className="flex w-full items-start gap-3 p-4 text-left">
                <span>{ok ? "✅" : "❌"}</span>
                <span className="flex-1 text-sm text-brand-900"><span className="text-ink-mute">{n + 1}.</span> {q.stem}</span>
              </button>
              {open === q.id && (
                <div className="space-y-2 border-t border-brand-100 p-4 text-sm">
                  <HighYieldBadge question={q} />
                  {!picked.length && <p className="font-bold text-ink-soft">You left this one blank.</p>}
                  {q.options.map((o, i) => (
                    <div key={i} className={`rounded-xl px-3 py-2 ${o.correct ? "bg-emerald-50" : picked.includes(i) ? "bg-rose-50" : "bg-brand-50/50"}`}>
                      <div className="font-semibold">{o.correct ? "✓ " : picked.includes(i) ? "✗ " : ""}{o.text}</div>
                      <div className="mt-0.5 text-ink-soft"><Cited text={o.rationale} lectureId={q.lectureId} /></div>
                    </div>
                  ))}
                  <SlidePicture lectureId={q.lectureId} source={q.source} />
                  <p><span className="font-bold">Concept:</span> {q.concept}</p>
                  <p><span className="font-bold">Tip:</span> {q.tip}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {upgradeOpen && <UpgradeModal feature="share_quiz" onClose={() => setUpgradeOpen(false)} />}
    </div>
  );
}
