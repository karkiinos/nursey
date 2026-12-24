"use client";
import StudyBear from "@/components/StudyBear";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { db, uid, topicStats, type Attempt, type Lecture, type StoredFile } from "@/lib/db";
import { addPhotos, addTranscript, studentNotes } from "@/lib/client";
import { beginJob, dropJob, endJob, runJob, useJob } from "@/lib/jobs";
import { finishExam, startQuiz, startMissed, weakTopics } from "@/lib/study";
import { useStudentProfile, type GateFeature } from "@/lib/plans";
import { Md } from "./Source";
import ExamChoice, { PRACTICE, toExam } from "./ExamChoice";
import TranscriptBox from "./TranscriptBox";
import UpgradeModal from "./UpgradeModal";

// ---------------------------------------------------------------- Quiz setup
export function QuizSetup({ lecture }: { lecture: Lecture }) {
  const router = useRouter();
  const { limits, isPro } = useStudentProfile();
  const [count, setCount] = useState(10);
  const [sata, setSata] = useState(3);
  const [focus, setFocus] = useState("");
  const [topics, setTopics] = useState<string[]>([]);
  const [mode, setMode] = useState(PRACTICE);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [upgradeFeature, setUpgradeFeature] = useState<GateFeature | null>(null);
  const attempts = useLiveQuery(
    async () => (await db.attempts.where("lectureIds").equals(lecture.id).toArray()).filter((a) => a.finishedAt).sort((a, b) => b.startedAt - a.startedAt),
    [lecture.id],
  );
  const inProgress = useLiveQuery(
    async () => (await db.attempts.where("lectureIds").equals(lecture.id).toArray()).filter((a) => !a.finishedAt).sort((a, b) => b.startedAt - a.startedAt),
    [lecture.id],
  );
  const qTotal = useLiveQuery(() => db.questions.where({ lectureId: lecture.id }).count(), [lecture.id]) ?? 0;
  const missedCount = useLiveQuery(async () => {
    const all = await db.attempts.where("lectureIds").equals(lecture.id).sortBy("startedAt");
    const last = new Map<string, boolean>();
    all.forEach((a) => Object.entries(a.correct).forEach(([q, ok]) => last.set(q, ok)));
    const flagged = new Set((await db.questions.where({ lectureId: lecture.id }).filter((q) => !!q.flagged).toArray()).map((q) => q.id));
    return [...last.entries()].filter(([q, ok]) => !ok && !flagged.has(q)).length;
  }, [lecture.id]);
  const allTopics = lecture.guide?.topics.map((t) => t.name) || [];
  const hasNotes = useLiveQuery(async () => !!(await studentNotes(lecture.id)), [lecture.id]) ?? false;

  const run = async (label: string, fn: () => Promise<string>) => {
    setBusy(label);
    setErr("");
    try {
      router.push(`/quiz/${await fn()}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy("");
    }
  };

  return (
    <div className="space-y-4">
      {!!inProgress?.length && <InProgressQuizzes attempts={inProgress} />}
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="card-cute space-y-5 rounded-3xl p-5">
        <div className="flex items-center justify-between text-xs font-semibold text-ink-soft">
          <h2 className="text-xl text-ink">NCLEX quiz</h2>
          <span>{qTotal} / {limits.maxQuestionsPerLecture} bank Qs</span>
        </div>

        <div>
          <div className="mb-2 text-sm font-semibold text-brand-900">Number of questions</div>
          <div className="flex gap-2">
            {[10, 15, 20, 25].map((n) => {
              const locked = !isPro && n > limits.maxQuestionsPerLecture;
              return (
                <button
                  key={n}
                  onClick={() => {
                    if (locked) {
                      setUpgradeFeature("more_questions");
                      return;
                    }
                    setCount(n);
                    setSata(Math.min(sata, n));
                  }}
                  className={`flex-1 rounded-2xl border py-2 text-sm font-bold transition ${
                    count === n
                      ? "border-ink bg-ink text-white"
                      : locked
                        ? "border-brand-100 bg-brand-50/40 text-ink-mute"
                        : "border-brand-200 bg-white text-brand-900 hover:bg-brand-50"
                  }`}
                >
                  {n} {locked ? "🔒" : ""}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="mb-2 flex justify-between text-sm font-semibold text-brand-900">
            <span>Select-all-that-apply (SATA)</span>
            <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-700">{sata} SATA</span>
          </div>
          <input type="range" min={0} max={count} value={sata} onChange={(e) => setSata(Number(e.target.value))} className="w-full accent-brand-600" />
        </div>

        {allTopics.length > 1 && (
          <div>
            <div className="mb-2 text-sm font-semibold text-brand-900">
              Topics <span className="font-normal text-ink-mute">{isPro ? "(none selected = whole lecture)" : "🔒 Pro"}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {allTopics.map((t) => (
                <button
                  key={t}
                  onClick={() => !isPro ? setUpgradeFeature("custom_quiz") : setTopics(topics.includes(t) ? topics.filter((x) => x !== t) : [...topics, t])}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    topics.includes(t) ? "border-brand-500 bg-brand-100 text-brand-700" : "border-brand-200 bg-white text-ink-soft hover:bg-brand-50"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        )}

        <label className="block">
          <span className="text-sm font-semibold text-brand-900">
            Focus on something specific <span className="font-normal text-ink-mute">{isPro ? "(optional)" : "🔒 Pro"}</span>
          </span>
          <input
            value={focus}
            readOnly={!isPro}
            onClick={() => !isPro && setUpgradeFeature("custom_quiz")}
            onChange={(e) => setFocus(e.target.value)}
            placeholder='e.g. "potassium-wasting diuretics" or "delegation"'
            className="mt-1 w-full rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm"
          />
        </label>

        <ExamChoice value={mode} onChange={setMode} count={count} />

        {err && <p className="text-sm text-rose-600">{err}</p>}
        <button
          disabled={!!busy}
          onClick={() => run("quiz", () => startQuiz(lecture.id, count, sata, { focus: focus || undefined, topics: topics.length ? topics : undefined, exam: toExam(mode, count) }))}
          className="btn-pink w-full rounded-2xl py-3 text-sm font-bold disabled:opacity-50"
        >
          {busy === "quiz" ? "Building your NCLEX quiz…" : mode.exam ? "Start nursing exam" : "Start nursing quiz ✨"}
        </button>
      </div>

      <div className="space-y-3">
        <button
          disabled={!!busy || !missedCount}
          onClick={() => run("missed", () => startMissed([lecture.id]))}
          className="card-cute w-full rounded-3xl p-4 text-left transition hover:border-brand-300 disabled:opacity-50"
        >
          <div className="font-bold text-brand-900">💗 Review missed questions</div>
          <div className="text-xs text-ink-soft">{missedCount || 0} you missed last time</div>
        </button>

        <button
          disabled={!!busy || (isPro && !hasNotes)}
          onClick={() => !isPro ? setUpgradeFeature("custom_quiz") : run("notes", () => startQuiz(lecture.id, 5, 1, { fromNotes: true }))}
          className="card-cute w-full rounded-3xl p-4 text-left transition hover:border-brand-300 disabled:opacity-50"
        >
          <div className="flex items-center justify-between font-bold text-brand-900">
            <span>📝 Quiz me on my notes</span>
            {!isPro && <span className="rounded-full bg-lavender-100 px-2 py-0.5 text-[10px] font-bold text-lavender-700">🔒 Pro</span>}
          </div>
          <div className="text-xs text-ink-soft">{hasNotes ? "5 new questions on what you wrote and highlighted" : "Write or highlight something first"}</div>
        </button>

        <button
          disabled={!!busy}
          onClick={() => {
            if (!isPro) {
              setUpgradeFeature("quiz_gaps");
              return;
            }
            run("gaps", async () => {
              const weak = await weakTopics(lecture.id);
              if (!weak.length) throw new Error("No weak topics right now. Nice work, Future RN!");
              return startQuiz(lecture.id, 10, 3, { topics: weak });
            });
          }}
          className="card-cute w-full rounded-3xl p-4 text-left transition hover:border-brand-300 disabled:opacity-50"
        >
          <div className="flex items-center justify-between font-bold text-brand-900">
            <span>{busy === "gaps" ? "Building…" : "🎯 Quiz my gaps"}</span>
            {!isPro && <span className="rounded-full bg-lavender-100 px-2 py-0.5 text-[10px] font-bold text-lavender-700">🔒 Pro</span>}
          </div>
          <div className="text-xs text-ink-soft">10 questions targeting topics under 75% mastery</div>
        </button>

        {!!attempts?.length && (
          <div className="card-cute rounded-3xl p-4">
            <div className="mb-2 font-bold text-brand-900">Past quizzes</div>
            <ul className="space-y-1.5 text-xs">
              {attempts.slice(0, 8).map((a) => {
                // Same score as the results page: right out of the questions she answered.
                const answered = Object.keys(a.correct).length;
                const r = Object.values(a.correct).filter(Boolean).length;
                return (
                  <li key={a.id}>
                    <Link href={`/quiz/${a.id}`} className="flex justify-between text-ink-soft hover:text-brand-700">
                      <span className="truncate">
                        {new Date(a.startedAt).toLocaleDateString()} · {a.exam ? "Exam" : a.kind === "missed" ? "Missed" : a.kind === "gaps" ? "Gaps" : "Quiz"}
                      </span>
                      <span className="font-bold text-brand-700">{answered ? Math.round((r / answered) * 100) : 0}%</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      {upgradeFeature && <UpgradeModal feature={upgradeFeature} onClose={() => setUpgradeFeature(null)} />}
    </div>
    </div>
  );
}

/** Unfinished quizzes (including ones still being written), so leaving a quiz never loses it. */
export function InProgressQuizzes({ attempts }: { attempts: Attempt[] }) {
  return (
    <div className="card-cute pastel-butter rounded-3xl p-4 sm:p-5">
      <div className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-ink">
        <span className="icon-bubble text-sm">📝</span> In progress
      </div>
      <ul className="space-y-2">
        {attempts.slice(0, 5).map((a) => {
          const answered = Object.keys(a.answers).length;
          const total = a.build ? a.build.count : a.questionIds.length;
          const status = a.build ? (a.build.error ? "Couldn't finish building" : a.questionIds.length && !a.exam ? `${answered} of ${total} answered · more on the way` : "Still writing questions…") : `${answered} of ${total} answered`;
          return (
            <li key={a.id} className="flex items-center gap-3 rounded-2xl border-[1.5px] border-line bg-white px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-extrabold text-ink">{a.title}</div>
                <div className="flex items-center gap-2 text-xs font-semibold text-ink-soft">
                  {a.build && !a.build.error && <span className="bounce-dot inline-block text-brand-500">●</span>}
                  {a.exam && "Exam · "}{status} · {new Date(a.startedAt).toLocaleDateString()}
                </div>
                {a.questionIds.length > 0 && total > 0 && (
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-brand-50">
                    <div className="h-full rounded-full bg-brand-300" style={{ width: `${(answered / total) * 100}%` }} />
                  </div>
                )}
              </div>
              <Link href={`/quiz/${a.id}`} className="btn-pink shrink-0 rounded-full px-4 py-1.5 text-xs">
                {a.questionIds.length ? "Continue" : "View"}
              </Link>
              <button
                onClick={() => {
                  if (a.exam) {
                    if (!confirm(answered ? "Hand in this exam now? Blank answers count as wrong." : "Discard this exam?")) return;
                    void (answered ? finishExam(a.id) : db.attempts.delete(a.id));
                    return;
                  }
                  if (!confirm(answered ? "End this quiz now? It moves to Past quizzes with the answers you checked." : "Discard this quiz?")) return;
                  // Keep checked answers (they feed the topic map and missed-question review); drop empty quizzes.
                  if (answered) void db.attempts.update(a.id, { finishedAt: Date.now(), questionIds: a.questionIds.filter((q) => q in a.answers) });
                  else void db.attempts.delete(a.id);
                }}
                className="shrink-0 rounded-full px-2 py-1 text-xs font-bold text-ink-mute hover:bg-brand-50 hover:text-ink"
                aria-label="Discard quiz"
                title="Discard"
              >
                ✕
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- Topic map
export function Topics({ lecture }: { lecture: Lecture }) {
  const stats = useLiveQuery(() => topicStats(lecture.id), [lecture.id]);
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const topics = lecture.guide?.topics || [];
  if (!stats) return null;
  const names = [...new Set([...topics.map((t) => t.name), ...stats.keys()])];
  return (
    <div className="space-y-2.5">
      {names.map((name) => {
        const t = topics.find((x) => x.name === name);
        const s = stats.get(name);
        const pct = s && s.answered ? s.right / s.answered : null;
        const status = pct === null ? "Not quizzed yet" : pct >= 0.75 ? "Solid 💗" : pct >= 0.5 ? "Getting there" : "Needs work";
        const color =
          pct === null
            ? "bg-brand-50 text-ink-soft"
            : pct >= 0.75
              ? "bg-emerald-50 text-emerald-700"
              : pct >= 0.5
                ? "bg-amber-50 text-amber-800"
                : "bg-rose-100 text-rose-700";
        return (
          <div key={name} className="card-cute flex flex-col gap-2 rounded-3xl p-4 sm:flex-row sm:items-center">
            <div className="flex-1">
              <div className="font-bold text-brand-900">{name}</div>
              {t && <div className="text-sm text-ink-soft">{t.summary} <span className="text-ink-mute">({t.sources})</span></div>}
            </div>
            <span className={`rounded-full px-3 py-0.5 text-xs font-bold ${color}`}>
              {status}{s?.answered ? ` · ${s.right}/${s.answered}` : ""}
            </span>
            <button
              disabled={!!busy}
              onClick={async () => {
                setBusy(name);
                try {
                  router.push(`/quiz/${await startQuiz(lecture.id, 5, 2, { topics: [name] })}`);
                } catch (e) {
                  alert((e as Error).message);
                  setBusy("");
                }
              }}
              className="rounded-xl btn-soft px-3.5 py-1.5 text-xs font-bold text-ink disabled:opacity-50"
            >
              {busy === name ? "Building…" : "Quiz this"}
            </button>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- Ask my notes (tutor)
export function Tutor({ lecture }: { lecture: Lecture }) {
  const { profile, limits, isPro, update } = useStudentProfile();
  const msgs = useLiveQuery(
    async () => (await db.chats.where("lectureId").equals(lecture.id).toArray()).sort((a, b) => a.at - b.at),
    [lecture.id],
  );
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState<string | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (msgs?.length || streaming !== null) {
      endRef.current?.scrollIntoView?.({ behavior: "smooth" });
    }
  }, [msgs?.length, streaming]);

  const send = async (text: string) => {
    if (!text.trim() || streaming !== null) return;
    if (!isPro && profile.tutorMessagesUsed >= limits.maxTutorMessages) {
      setUpgradeOpen(true);
      return;
    }
    setInput("");
    update({ tutorMessagesUsed: profile.tutorMessagesUsed + 1 });
    await db.chats.add({ id: uid(), lectureId: lecture.id, role: "user", content: text, at: Date.now() });
    const history = await db.chats.where({ lectureId: lecture.id }).sortBy("at");
    setStreaming("");
    const job = `ask:${lecture.id}`;
    beginJob({ key: job, title: lecture.title, doing: "Answering your question", done: "Your question has an answer", href: `/lecture/${lecture.id}?tab=ask`, estimateMs: 20_000, quiet: true });
    let out = "";
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: lecture.notes, messages: history.slice(-20).map((m) => ({ role: m.role, content: m.content })) }),
      });
      if (!res.ok || !res.body) {
        // Never fake an answer: say what went wrong.
        const data = await res.json().catch(() => ({}));
        out = `⚠️ ${data.error || "The tutor isn't available right now. Please try again."}`;
      } else {
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          out += dec.decode(value, { stream: true });
          setStreaming(out);
        }
      }
    } catch {
      out = `${out ? `${out}\n\n` : ""}⚠️ The connection dropped. Please ask again.`;
    }
    await db.chats.add({ id: uid(), lectureId: lecture.id, role: "assistant", content: out, at: Date.now() });
    endJob(job);
    if (location.pathname === `/lecture/${lecture.id}`) dropJob(job); // she is here and can see it
    setStreaming(null);
  };

  const starters = [
    "Explain the hardest concept in this lecture simply",
    "What will most likely be on the exam?",
    "Quiz me one NCLEX question at a time",
    "Make me a comparison table of the drugs",
  ];

  return (
    <>
      <div className="card-cute flex h-[70vh] flex-col rounded-3xl">
        <div className="flex items-center justify-between border-b border-brand-100 px-4 py-2.5 text-xs text-ink-soft">
          <span className="font-bold text-brand-700">🩺 Clinical Instructor · Ask My Notes</span>
          <span>
            {profile.tutorMessagesUsed}/{limits.maxTutorMessages} chats used
          </span>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {!msgs?.length && streaming === null && (
            <div className="py-6 text-center">
              <StudyBear reading className="mx-auto mb-4 w-28" />
              <p className="mt-2 font-bold text-brand-900">Ask anything about this lecture</p>
              <p className="text-sm text-ink-soft">Grounded strictly in your professor&apos;s slides, with slide citations.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {starters.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="rounded-full border border-brand-200 bg-brand-50/50 px-3.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {msgs?.map((m) => <Bubble key={m.id} role={m.role} text={m.content} />)}
          {streaming !== null && <Bubble role="assistant" text={streaming || "Thinking clinically…"} />}
          <div ref={endRef} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2 border-t border-brand-100 p-3">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about meds, labs, priority care…"
            className="flex-1 rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm"
          />
          <button disabled={streaming !== null || !input.trim()} className="btn-pink rounded-xl px-4 text-sm font-bold disabled:opacity-40">
            Send
          </button>
        </form>
        {!!msgs?.length && (
          <button onClick={() => db.chats.where({ lectureId: lecture.id }).delete()} className="pb-2 text-xs text-ink-mute hover:text-brand-700">
            Clear chat
          </button>
        )}
      </div>
      {upgradeOpen && <UpgradeModal feature="tutor_limit" onClose={() => setUpgradeOpen(false)} />}
    </>
  );
}

function Bubble({ role, text }: { role: string; text: string }) {
  return role === "user" ? (
    <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-brand-600 px-4 py-2 text-sm text-white">{text}</div>
  ) : (
    <div className="max-w-[95%] rounded-2xl rounded-bl-md bg-brand-50/80 px-4 py-2.5 text-sm"><Md>{text}</Md></div>
  );
}

// ---------------------------------------------------------------- My notes
/**
 * File types safe to open in a new tab. Anything else (an SVG, HTML…) could run script on Nursely's
 * own address if opened, so it's downloaded instead.
 */
const OPEN_IN_TAB = new Set(["image/jpeg", "image/png", "image/gif", "image/webp", "application/pdf"]);
const opensInTab = (f: StoredFile) => OPEN_IN_TAB.has(f.blob.type) && OPEN_IN_TAB.has(f.mime);

export function Sources({ lecture }: { lecture: Lecture }) {
  const { limits, isPro } = useStudentProfile();
  const files = useLiveQuery(
    async () => (await db.files.where("lectureId").equals(lecture.id).toArray()).sort((a, b) => a.addedAt - b.addedAt),
    [lecture.id],
  );
  const [urls, setUrls] = useState<Record<string, string>>({});
  const jobKey = `photos:${lecture.id}`;
  const { busy, error: err } = useJob(jobKey);
  const [showNotes, setShowNotes] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const pick = useRef<HTMLInputElement>(null);
  const cam = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!files) return;
    const u: Record<string, string> = {};
    files.forEach((f) => (u[f.id] = URL.createObjectURL(f.blob)));
    setUrls(u);
    return () => Object.values(u).forEach(URL.revokeObjectURL);
  }, [files]);

  const add = async (list: FileList | null) => {
    if (!list?.length) return;
    const currentPhotos = (files || []).filter((f) => f.kind === "photo").length;
    if (!isPro && currentPhotos + list.length > limits.maxPhotosPerLecture) {
      setUpgradeOpen(true);
      return;
    }
    const picked = Array.from(list); // copied now: the file box is emptied right after this
    await runJob(
      { key: jobKey, title: lecture.title, doing: "Reading your photos", done: "Your photos are in the study guide", href: `/lecture/${lecture.id}?tab=sources`, estimateMs: 90_000 },
      () => addPhotos(lecture.id, picked),
    );
  };

  if (!files) return null;
  const docs = files.filter((f) => f.kind === "document");
  const photos = files.filter((f) => f.kind === "photo");

  return (
    <div className="space-y-4">
      <div className="card-cute rounded-3xl p-5">
        <div className="mb-2 font-bold text-brand-900">📄 Documents</div>
        {docs.length ? (
          <ul className="space-y-1 text-sm">
            {docs.map((f) => (
              <li key={f.id}>
                <a href={urls[f.id]} target="_blank" rel="noreferrer" download={opensInTab(f) ? undefined : f.name} className="font-medium text-brand-700 underline">
                  {f.name}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-soft">No uploaded documents yet.</p>
        )}
      </div>

      <div className="card-cute rounded-3xl p-5">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <span className="font-bold text-brand-900">📸 Whiteboard photos &amp; screenshots</span>
          <div className="ml-auto flex gap-2">
            <button disabled={busy} onClick={() => (isPro ? cam.current?.click() : setUpgradeOpen(true))} className="rounded-xl btn-soft px-3 py-1.5 text-xs font-bold text-ink disabled:opacity-50">
              📷 Take photo
            </button>
            <button disabled={busy} onClick={() => (isPro ? pick.current?.click() : setUpgradeOpen(true))} className="btn-pink rounded-xl px-3 py-1.5 text-xs font-bold disabled:opacity-50">
              + Add images{!isPro && " 🔒"}
            </button>
          </div>
        </div>
        <p className="mb-3 text-xs text-ink-soft">
          Snap the whiteboard, a clinical handout, or a med chart. Nursely folds it straight into your study guide &amp; quizzes.
        </p>
        <input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        {busy && <p className="mb-2 text-sm text-amber-700">⏳ Reading your images and updating the study guide. You can use other pages meanwhile.</p>}
        {err && <p className="mb-2 text-sm text-rose-600">{err}</p>}
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {photos.map((f, i) => (
            <a
              key={f.id}
              href={urls[f.id]}
              target="_blank"
              rel="noreferrer"
              download={opensInTab(f) ? undefined : f.name}
              className="relative block"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={urls[f.id]} alt={f.name} className="aspect-square w-full rounded-xl object-cover" />
              <span className="absolute bottom-1 left-1 rounded-md bg-brand-900/75 px-1.5 text-[11px] text-white">Photo {i + 1}</span>
            </a>
          ))}
        </div>
      </div>

      <AddTranscript lecture={lecture} />

      <div className="card-cute rounded-3xl p-5">
        <button onClick={() => setShowNotes(!showNotes)} className="font-bold text-brand-900">
          {showNotes ? "▾" : "▸"} What Nursely read from your slides
        </button>
        <p className="text-xs text-ink-soft">Every NCLEX question and rationale is strictly grounded in this text.</p>
        {showNotes && <div className="mt-3 border-t border-brand-100 pt-3"><Md>{lecture.notes}</Md></div>}
      </div>

      {upgradeOpen && <UpgradeModal feature="more_photos" onClose={() => setUpgradeOpen(false)} />}
    </div>
  );
}

/** Adds what the professor said out loud to a lecture that is already here. */
function AddTranscript({ lecture }: { lecture: Lecture }) {
  const [text, setText] = useState("");
  const jobKey = `transcript:${lecture.id}`;
  const { busy, error } = useJob(jobKey);
  const add = async () => {
    const said = text;
    const before = lecture.notes;
    setText("");
    await runJob(
      { key: jobKey, title: lecture.title, doing: "Adding your transcript", done: "Your transcript is in the study guide", href: `/lecture/${lecture.id}?tab=sources`, estimateMs: 60_000 },
      () => addTranscript(lecture.id, said),
    );
    // Give her words back only if they weren't kept, so she never pastes them twice.
    if ((await db.lectures.get(lecture.id))?.notes === before) setText(said);
  };
  return (
    <div className="card-cute rounded-3xl p-5">
      <div className="font-bold text-brand-900">🎙️ What your professor said</div>
      <p className="mb-3 text-xs text-ink-soft">
        Add a transcript to catch what wasn&apos;t on the slides. Nursely rewrites the study guide with it, and new questions and answers can cite it.
      </p>
      <TranscriptBox value={text} onChange={setText} />
      {busy && <p className="mt-2 text-sm text-amber-700">⏳ Adding it and updating the study guide. You can use other pages meanwhile.</p>}
      {error && <p role="alert" className="mt-2 text-sm text-rose-600">{error}</p>}
      <button disabled={busy || !text.trim()} onClick={() => void add()} className="btn-pink mt-3 rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-50">
        Add transcript
      </button>
    </div>
  );
}
