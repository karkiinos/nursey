"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { startExamReview, startMissed } from "@/lib/study";
import { courseBadgeClass, useStudentProfile } from "@/lib/plans";
import UpgradeModal from "@/components/UpgradeModal";

const EXAMPLE_BARS = [
  { name: "Heart failure", right: 16, total: 20 },
  { name: "Acute coronary syndrome", right: 13, total: 20 },
  { name: "Shock", right: 7, total: 15 },
];

export default function ExamReview() {
  const router = useRouter();
  const { isPro } = useStudentProfile();
  const lectures = useLiveQuery(async () => (await db.lectures.orderBy("createdAt").toArray()).filter((l) => l.status === "ready"), []);
  const [picked, setPicked] = useState<string[]>([]);
  const [count, setCount] = useState(50);
  const [title, setTitle] = useState("");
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
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="font-display text-3xl font-bold text-brand-950 sm:text-4xl">Exam Review</h1>
          <span className="rounded-md bg-brand-700 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
            PRO
          </span>
        </div>
        <p className="mt-1 text-sm text-[#6b4658]">
          One quiz across every lecture on your exam, with the questions you&apos;ve missed first.
        </p>
      </div>

      {!isPro ? (
        /* Signature Visual Preview Card for Free Users */
        <div className="space-y-4">
          <div className="card-cute rounded-3xl p-6 sm:p-7">
            <div className="text-xs font-bold text-[#7a5467]">Example: Med-Surg II, Exam 2</div>
            <h2 className="font-display mt-1 text-2xl font-bold text-brand-950">
              55 questions from 3 lectures
            </h2>
            <p className="mt-1 text-xs text-[#7a5467]">
              Built from your own lecture quizzes, so it&apos;s ready in seconds.
            </p>

            <div className="mt-5 space-y-4">
              {EXAMPLE_BARS.map((bar) => (
                <div key={bar.name}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-brand-950">{bar.name}</span>
                    <span className="text-[#7a5467]">{bar.right} of {bar.total} right</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-brand-100">
                    <div
                      className="h-full rounded-full bg-brand-600"
                      style={{ width: `${Math.round((bar.right / bar.total) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <p className="mt-4 text-xs text-[#6b4658]">
              At the end you see which lecture needs more work. Here, <strong className="text-brand-900">Shock</strong>.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button onClick={() => setUpgradeOpen(true)} className="btn-pink rounded-full px-5 py-2 text-xs font-bold">
                See Pro
              </button>
              <Link
                href="/calendar"
                className="rounded-full border border-brand-200 bg-white px-4 py-2 text-xs font-bold text-brand-900 hover:bg-brand-50"
              >
                Back to Today
              </Link>
            </div>
          </div>

          <p className="text-xs text-[#8a6578]">Quizzing one lecture at a time stays free, as usual.</p>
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
                    className="h-4 w-4 accent-[#db2777]"
                    checked={picked.includes(l.id)}
                    onChange={() => setPicked(picked.includes(l.id) ? picked.filter((p) => p !== l.id) : [...picked, l.id])}
                  />
                  <span className="text-sm font-medium text-brand-900">{l.title}</span>
                </label>
              ))}
            </div>
          ))}
          {!lectures.length && (
            <div className="card-cute rounded-3xl p-6 text-center text-sm text-[#6b4658]">
              Upload or try a sample lecture in <Link href="/library" className="font-bold text-brand-700 underline">Library</Link> first.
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
                      count === n ? "border-brand-600 bg-brand-600 text-white" : "border-brand-200 bg-white text-brand-900 hover:bg-brand-50"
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
            {err && <p className="text-sm text-rose-600">{err}</p>}
            <button
              disabled={!picked.length || !!busy}
              onClick={() => go("review", () => startExamReview(picked, count, title))}
              className="btn-pink w-full rounded-full py-3 text-sm font-bold disabled:opacity-40"
            >
              {busy === "review" ? "Building your cumulative review…" : `Start ${count}-question exam review ✨`}
            </button>
            <button
              disabled={!picked.length || !!busy}
              onClick={() => go("missed", () => startMissed(picked))}
              className="w-full rounded-full border border-brand-300 bg-white py-2.5 text-sm font-bold text-brand-700 hover:bg-brand-50 disabled:opacity-40"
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
