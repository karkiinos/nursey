"use client";
import StudyBear from "@/components/StudyBear";
import { BookHeart, BookOpen, Brain, ListChecks, Layers, MessagesSquare, Network, NotebookPen, Paperclip } from "lucide-react";
import { Component, Suspense, use, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db, deleteLecture, moveLecture, type Lecture as LectureRow } from "@/lib/db";
import { isLectureRunning, retryLecture } from "@/lib/client";
import { useKept } from "@/lib/kept";
import { startQuiz } from "@/lib/study";
import { courseBadgeClass, useStudentProfile, type GateFeature } from "@/lib/plans";
import { ProGate } from "@/components/Paywall";
import { SourceProvider } from "@/components/Source";
import { EstimatedProgress, FINISHING_MESSAGES, StepProgress } from "@/components/Progress";
import { StudyToy } from "@/components/StudyArt";
import GuideView from "@/components/GuideView";
import Flashcards from "@/components/Flashcards";
import StoryView from "@/components/StoryView";
import LearnMode from "@/components/LearnMode";
import { QuizSetup, Topics, Tutor, Sources } from "@/components/LectureTabs";
import { Highlightable, MyNotes } from "@/components/StudyNotes";

const TABS = [
  ["guide", "Study guide", BookOpen],
  ["story", "Story", BookHeart],
  ["learn", "Learn", Brain],
  ["quiz", "Quiz", ListChecks],
  ["cards", "Flashcards", Layers],
  ["ask", "Ask my notes", MessagesSquare],
  ["topics", "Topic map", Network],
  ["notes", "My notes", NotebookPen],
  ["sources", "Sources", Paperclip],
] as const;
type Tab = (typeof TABS)[number][0];
/** The free lecture is its study guide, quiz and first deck. These tabs are Pro only. */
const PRO_TABS: Partial<Record<Tab, GateFeature>> = { learn: "learn_mode", ask: "tutor_limit", topics: "topic_map" };

class TabBoundary extends Component<{ children: ReactNode; resetKey: string }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="card-cute rounded-3xl p-6 text-center">
          <p className="font-bold text-brand-900">Something hiccuped loading this tab.</p>
          <button
            onClick={() => this.setState({ hasError: false })}
            className="btn-pink mt-3 rounded-full px-4 py-2 text-xs font-bold"
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const QUIZ_ESTIMATE_MS = 140000;

/** Is anything really working on this lecture? Only says no after two checks in a row, so a job that is just starting isn't called stopped. */
function useRunning(id: string, processing: boolean) {
  const [running, setRunning] = useState(true);
  useEffect(() => {
    setRunning(true);
    if (!processing) return;
    let misses = 0;
    const t = setInterval(async () => {
      misses = (await isLectureRunning(id)) ? 0 : misses + 1;
      setRunning(misses < 2);
    }, 1200);
    return () => clearInterval(t);
  }, [id, processing]);
  return running;
}

/** Sits above the open study guide while the quiz and flashcards are still being written. */
function FinishingBanner({ lecture, running, questionCount, openQuiz }: { lecture: LectureRow; running: boolean; questionCount: number; openQuiz: () => void }) {
  const [openedAt] = useState(() => Date.now());
  const wasWorking = useRef(false);
  const [justFinished, setJustFinished] = useState(false);
  useEffect(() => {
    if (lecture.status === "processing") wasWorking.current = true;
    else if (lecture.status === "ready" && wasWorking.current) {
      wasWorking.current = false;
      setJustFinished(true);
    }
  }, [lecture.status]);

  if (lecture.status === "ready") {
    if (!justFinished) return null;
    return (
      <div role="status" className="card-cute pop-in mb-5 flex flex-wrap items-center gap-3 rounded-3xl p-4">
        <StudyToy name="quiz" size={52} />
        <p className="min-w-0 flex-1 font-bold text-ink">Your quiz and flashcards are ready!</p>
        <button onClick={() => { setJustFinished(false); openQuiz(); }} className="btn-pink rounded-full px-5 py-2 text-sm font-bold">Go to quiz</button>
        <button onClick={() => setJustFinished(false)} className="px-2 text-sm font-bold text-ink-mute">Dismiss</button>
      </div>
    );
  }
  if (lecture.status === "processing" && running) {
    return (
      <div className="card-cute mb-5 rounded-3xl p-5">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <p className="min-w-0 flex-1 text-sm font-bold text-ink">
            {questionCount
              ? "Your study guide and first questions are ready. The rest is on the way."
              : "Your study guide is ready. Start reading while we finish your quiz and flashcards."}
          </p>
          {questionCount > 0 && <button onClick={openQuiz} className="btn-pink rounded-full px-5 py-2 text-sm font-bold">Go to quiz</button>}
        </div>
        <EstimatedProgress compact startedAt={lecture.stepAt ?? openedAt} estimateMs={QUIZ_ESTIMATE_MS} messages={FINISHING_MESSAGES} />
        <p className="mt-2 text-xs text-ink-mute">Use the rest of Nursely while this finishes. We&apos;ll tell you when it&apos;s done.</p>
      </div>
    );
  }
  return (
    <div role="alert" className="card-cute mb-5 flex flex-wrap items-center gap-3 rounded-3xl p-5">
      <p className="min-w-0 flex-1 text-sm font-semibold text-ink">
        {lecture.status === "error"
          ? `Your quiz or flashcards didn't finish. ${lecture.statusText || ""}`
          : "Your quiz and flashcards stopped because Nursely was closed."}
      </p>
      <button onClick={() => retryLecture(lecture.id)} className="btn-pink rounded-full px-5 py-2 text-sm font-bold">Finish them</button>
    </div>
  );
}

/** Which pipeline step the status text describes, and how long that step has been running. */
function ProcessingProgress({ statusText, stepAt }: { statusText: string; stepAt?: number }) {
  const step = /guide/i.test(statusText) ? 1 : /quiz|flashcard/i.test(statusText) ? 2 : 0;
  const [openedAt] = useState(() => Date.now());
  return (
    <StepProgress
      steps={["Reading slides", "Study guide", "Quiz & flashcards"]}
      current={step}
      stepStartedAt={stepAt ?? openedAt}
      estimatesMs={[30000, 45000, QUIZ_ESTIMATE_MS]}
    />
  );
}

export default function LecturePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <Suspense>
      <Lecture id={id} />
    </Suspense>
  );
}

function Lecture({ id }: { id: string }) {
  const router = useRouter();
  const search = useSearchParams();
  const [savedTab, setTab] = useKept<Tab>(`nursely_tab:${id}`, "guide");
  // A link with ?tab= opens that tab the first time; after that, the one she picked stays open.
  const asked = TABS.find(([k]) => k === search.get("tab"))?.[0];
  const [followLink, setFollowLink] = useState(!!asked);
  useEffect(() => {
    if (followLink && asked) {
      setTab(asked);
      setFollowLink(false);
    }
  }, [followLink, asked, setTab]);
  const tab = followLink && asked ? asked : savedTab;
  const lecture = useLiveQuery(() => db.lectures.get(id), [id]);
  const folders = useLiveQuery(() => db.folders.orderBy("createdAt").toArray(), []);
  const { isPro, account } = useStudentProfile();
  const [editing, setEditing] = useState(false);
  const startingQuiz = useRef(false);
  const processing = lecture?.status === "processing";
  const running = useRunning(id, processing);
  const questionCount = useLiveQuery(() => db.questions.where({ lectureId: id }).count(), [id]) ?? 0;
  // Cards she made herself don't count: the AI deck is still on its way.
  const cardCount = useLiveQuery(() => db.cards.where({ lectureId: id }).filter((c) => !c.mine).count(), [id]) ?? 0;

  /** Opens the quiz she already started on this lecture, or starts one. */
  const openFirstQuiz = async () => {
    if (startingQuiz.current) return;
    startingQuiz.current = true;
    try {
      const open = await db.attempts.where("lectureIds").equals(id).filter((a) => !a.finishedAt && !a.exam && a.kind === "quiz").first();
      router.push(`/quiz/${open?.id ?? (await startQuiz(id, 10, 3))}`);
    } finally {
      startingQuiz.current = false;
    }
  };

  if (lecture === undefined) return null;
  if (!lecture) return <p className="text-center text-ink-soft">Lecture not found. <Link href="/library" className="font-bold text-brand-700 underline">Back to Library</Link></p>;

  // The study guide opens as soon as it exists; the quiz and flashcards finish behind it.
  if (lecture.status !== "ready" && !lecture.guide) {
    return (
      <div className="card-cute mx-auto max-w-xl rounded-[2rem] p-6 text-center sm:p-9">
        <StudyBear reading className="mx-auto mb-5 w-32" />
        <h1 className="text-2xl text-ink">{lecture.title}</h1>
        {lecture.status === "processing" ? (
          <>
            <div className="mt-6">
              <ProcessingProgress statusText={lecture.statusText || ""} stepAt={lecture.stepAt} />
            </div>
            {questionCount > 0 && (
              <div className="pop-in mt-5 rounded-3xl bg-brand-50 p-4">
                <p className="font-bold text-ink">Your first questions are ready!</p>
                <button onClick={openFirstQuiz} className="btn-pink mt-3 rounded-full px-6 py-2.5 text-sm font-bold">Start the quiz</button>
              </div>
            )}
            <p className="mt-5 text-sm text-ink-soft">Your study guide opens here as soon as it&apos;s ready. You can use the rest of Nursely while you wait. We&apos;ll tell you when it&apos;s done.</p>
            {!running && (
              <button onClick={() => retryLecture(id)} className="btn-pink mt-5 rounded-full px-5 py-2 text-sm font-bold">
                This stopped when Nursely was closed. Pick it back up
              </button>
            )}
          </>
        ) : (
          <>
            <p className="mt-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{lecture.statusText}</p>
            <div className="mt-4 flex justify-center gap-3">
              <button onClick={() => retryLecture(id)} className="btn-pink rounded-xl px-4 py-2 text-sm font-bold">Try again</button>
              <button
                onClick={async () => {
                  if (confirm("Delete this lecture?")) {
                    await deleteLecture(id);
                    router.push("/library");
                  }
                }}
                className="rounded-xl border border-brand-200 px-4 py-2 text-sm"
              >
                Delete
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  // Until these exist, their tabs say "on the way" instead of offering to make (and pay for) a second set.
  const onTheWay =
    processing && running && ((["quiz", "learn", "topics"].includes(tab) && !questionCount) || (tab === "cards" && !cardCount));

  return (
    <SourceProvider>
      <div className="page-band lesson-title">
        <StudyBear reading />
        <Link href="/library" className="mb-1 inline-block text-xs font-bold text-ink/70 hover:text-brand-700">← Library</Link>
        {editing ? (
          <input
            autoFocus
            defaultValue={lecture.title}
            onBlur={async (e) => {
              await db.lectures.update(id, { title: e.target.value || lecture.title });
              setEditing(false);
            }}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            className="mt-1 w-full rounded-xl border border-brand-300 bg-white px-3 py-1 text-2xl font-extrabold text-brand-900"
          />
        ) : (
          <h1 className="mb-3 text-3xl leading-tight text-ink sm:text-4xl" onDoubleClick={() => setEditing(true)}>
            {lecture.title}
          </h1>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full border-[1.5px] border-line px-3 py-0.5 text-xs font-extrabold ${courseBadgeClass(lecture.course)}`}>
            {lecture.course}
          </span>
          {!!folders?.length && (
            <select
              aria-label="Class folder"
              value={lecture.folderId && folders.some((f) => f.id === lecture.folderId) ? lecture.folderId : ""}
              onChange={(e) => moveLecture(id, e.target.value || undefined)}
              className="!rounded-full !border-2 !border-line px-3 py-0.5 text-xs font-extrabold"
            >
              <option value="">📁 No folder</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>📁 {f.name}</option>
              ))}
            </select>
          )}
        </div>

        <div className="mt-2 flex gap-3 text-xs font-bold text-ink/70">
          <button onClick={() => setEditing(true)} className="hover:text-brand-700">Rename</button>
          <button
            onClick={async () => {
              const c = prompt("Nursing course name", lecture.course);
              if (c) await db.lectures.update(id, { course: c });
            }}
            className="hover:text-brand-700"
          >
            Move to course
          </button>
          <button
            onClick={async () => {
              if (confirm("Delete this lecture and everything made from it?")) {
                await deleteLecture(id);
                router.push("/library");
              }
            }}
            className="hover:text-red-600"
          >
            Delete
          </button>
        </div>
      </div>

      <div className="mb-5">
        <nav className="card-cute study-tabs" aria-label="Lecture tools">
          {TABS.map(([k, label, Icon]) => (
            <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k}>
              <Icon size={21} strokeWidth={1.85} /><span>{label}{PRO_TABS[k] && account.loaded && !isPro && <span title="Pro feature"> 🔒</span>}</span>
            </button>
          ))}
        </nav>
      </div>

      <FinishingBanner lecture={lecture} running={running} questionCount={questionCount} openQuiz={() => setTab("quiz")} />

      {PRO_TABS[tab] && !isPro ? (
        <ProGate feature={PRO_TABS[tab]}>{null}</ProGate>
      ) : onTheWay ? (
        <section className="card-cute rounded-3xl px-6 py-10 text-center">
          <StudyBear reading className="mx-auto mb-4 w-32" />
          <h2 className="text-2xl">{tab === "cards" ? "Your flashcards are on the way" : "Your questions are on the way"}</h2>
          <p className="mt-2 text-sm text-ink-soft">This opens by itself as soon as they&apos;re written. Your study guide is ready now.</p>
          <button onClick={() => setTab("guide")} className="btn-pink mt-5 rounded-full px-6 py-2.5 text-sm font-bold">Read the study guide</button>
        </section>
      ) : (
      <TabBoundary resetKey={tab}>
        {tab === "guide" && <Highlightable lectureId={id} from="Study guide"><GuideView lecture={lecture} /></Highlightable>}
        {tab === "story" && <Highlightable lectureId={id} from="Story"><StoryView lecture={lecture} /></Highlightable>}
        {tab === "learn" && <Highlightable lectureId={id} from="Learn"><LearnMode lecture={lecture} /></Highlightable>}
        {tab === "quiz" && <QuizSetup lecture={lecture} />}
        {tab === "cards" && <Flashcards lectureId={id} title={lecture.title} href={`/lecture/${id}?tab=cards`} />}
        {tab === "ask" && <Highlightable lectureId={id} from="Ask my notes"><Tutor lecture={lecture} /></Highlightable>}
        {tab === "topics" && <Topics lecture={lecture} />}
        {tab === "notes" && <MyNotes lecture={lecture} />}
        {tab === "sources" && <Sources lecture={lecture} />}
      </TabBoundary>
      )}
    </SourceProvider>
  );
}
