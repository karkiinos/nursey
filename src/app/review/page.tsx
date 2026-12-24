"use client";
import StudyBear from "@/components/StudyBear";
import { useState } from "react";
import { StudyToy } from "@/components/StudyArt";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { useSaved } from "@/lib/useSaved";
import { startExamReview, startMissed } from "@/lib/study";
import { courseBadgeClass, useStudentProfile } from "@/lib/plans";
import ExamChoice, { PRACTICE, toExam } from "@/components/ExamChoice";
import UpgradeModal from "@/components/UpgradeModal";
import { InProgressQuizzes } from "@/components/LectureTabs";

const EXAMPLE_BARS = [
  { name: "Heart failure", right: 16, total: 20 },
  { name: "Acute coronary syndrome", right: 13, total: 20 },
  { name: "Shock", right: 7, total: 15 },
];

export default function ExamReview() {
  const router = useRouter();
  const { isPro } = useStudentProfile();
  const lectures = useSaved("review-lectures", async () => (await db.lectures.orderBy("createdAt").toArray()).filter((l) => l.status === "ready"));
  const unfinished = useLiveQuery(
    async () => (await db.attempts.filter((a) => a.kind === "review" && !a.finishedAt && !a.folderId).toArray()).sort((a, b) => b.startedAt - a.startedAt),
    [],
  );
  const [picked, setPicked] = useState<string[]>([]);
  const [count, setCount] = useState(50);
  const [title, setTitle] = useState("");
  const [mode, setMode] = useState(PRACTICE);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  if (!lectures) return null;

  const courses = new Map<string, typeof lectures>();
  lectures.forEach((l) => courses.set(l.course, [...(courses.get(l.course) || []), l]));

  const go = async (kind: string, fn: () => Promise<string>) => {
    setBusy(kind);
    setErr("");
    try {
      router.push(`/quiz/${await fn()}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy("");
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="page-intro">
        <div className="flex items-center gap-2.5">
          <StudyToy name="target" size={48} />
          <h1 className="font-display text-4xl font-extrabold text-ink sm:text-4xl">Exam review</h1>
          <span className="rounded-full bg-brand-700 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
            PRO
          </span>
        </div>
        <p className="mt-1 text-sm text-ink-soft">
          One quiz across every lecture on your exam, with the questions you&apos;ve missed first.
        </p>
      </div>

      {!!unfinished?.length && <InProgressQuizzes attempts={unfinished} />}

      {!isPro ? (
        /* Signature Visual Preview Card for Free Users */
        <div className="space-y-4">
          <div className="card-cute rounded-3xl p-6 sm:p-7">
            <StudyBear reading className="float-right ml-3 w-20 sm:w-24" />
            <h2 className="font-display mt-1 text-2xl font-extrabold text-ink">
              55 questions from 3 lectures
            </h2>
            <p className="mt-1 text-xs text-ink-soft">
              An example review for Med-Surg II, Exam 2.
            </p>

            <div className="clear-both space-y-6 pt-6">
              {EXAMPLE_BARS.map((bar) => (
                <div key={bar.name}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-extrabold text-ink">{bar.name}</span>
                    <span className="text-ink-soft">{bar.right} of {bar.total} right</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-brand-100">
                    <div
                      className="h-full rounded-full bg-brand-500"
                      style={{ width: `${Math.round((bar.right / bar.total) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <p className="mt-4 text-xs text-ink-soft">
              At the end you see which lecture needs more work. Here, <strong className="text-brand-900">Shock</strong>.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button onClick={() => setUpgradeOpen(true)} className="btn-pink rounded-full px-5 py-2 text-xs font-bold">
                See Pro
              </button>
              <Link
                href="/library"
                className="rounded-full btn-soft px-4 py-2 text-xs font-bold text-ink"
              >
                Back to Library
              </Link>
            </div>
          </div>

        </div>
      ) : (
        /* Full Interactive Multi-Lecture Exam Review Builder (Pro) */
        <div className="space-y-5">
          {[...courses.entries()].map(([course, list]) => (
            <div key={course} className="card-cute rounded-3xl p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${courseBadgeClass(course)}`}>{course}</span>
                <button
                  onClick={() => {
                    const ids = list.map((l) => l.id);
                    const all = ids.every((i) => picked.includes(i));
                    setPicked(all ? picked.filter((p) => !ids.includes(p)) : [...new Set([...picked, ...ids])]);
                  }}
                  className="text-xs font-bold text-brand-700 hover:underline"
                >
                  Select all
                </button>
              </div>
              {list.map((l) => (
                <label key={l.id} className="flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-brand-50/70">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-brand-600"
                    checked={picked.includes(l.id)}
                    onChange={() => setPicked(picked.includes(l.id) ? picked.filter((p) => p !== l.id) : [...picked, l.id])}
                  />
                  <span className="text-sm font-medium text-brand-900">{l.title}</span>
                </label>
              ))}
            </div>
          ))}
          {!lectures.length && (
            <div className="card-cute rounded-3xl p-6 text-center text-sm text-ink-soft">
              Upload a lecture in <Link href="/library" className="font-bold text-brand-700 underline">Library</Link> first.
            </div>
          )}

          <div className="card-cute space-y-4 rounded-3xl p-5">
            <div>
              <div className="mb-2 text-sm font-semibold text-brand-900">Number of questions</div>
              <div className="flex gap-2">
                {[25, 50, 75, 100].map((n) => (
                  <button
                    key={n}
                    onClick={() => setCount(n)}
                    className={`flex-1 rounded-2xl border py-2 text-sm font-bold transition ${
                      count === n ? "border-ink bg-ink text-white" : "border-brand-200 bg-white text-brand-900 hover:bg-brand-50"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Name your exam, e.g. Med-Surg II Exam 2"
              className="w-full rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm"
            />
            <ExamChoice value={mode} onChange={setMode} count={count} />
            {err && <p className="text-sm text-rose-600">{err}</p>}
            <button
              disabled={!picked.length || !!busy}
              onClick={() => go("review", () => startExamReview(picked, count, title, undefined, toExam(mode, count)))}
              className="btn-pink w-full rounded-full py-3 text-sm font-bold disabled:opacity-40"
            >
              {busy === "review" ? "Opening your exam review…" : mode.exam ? `Start ${count}-question practice exam` : `Start ${count}-question exam review ✨`}
            </button>
            <button
              disabled={!picked.length || !!busy}
              onClick={() => go("missed", () => startMissed(picked))}
              className="w-full rounded-full btn-soft py-2.5 text-sm font-bold text-ink disabled:opacity-40"
            >
              Only questions I&apos;ve missed in these lectures
            </button>
          </div>
        </div>
      )}

      {upgradeOpen && <UpgradeModal feature="exam_review" onClose={() => setUpgradeOpen(false)} />}
    </div>
  );
}
