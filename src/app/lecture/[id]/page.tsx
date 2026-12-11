"use client";
import { Component, Suspense, use, useEffect, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db, deleteLecture, moveLecture } from "@/lib/db";
import { retryLecture } from "@/lib/client";
import { courseBadgeClass } from "@/lib/plans";
import { SourceProvider } from "@/components/Source";
import { StepProgress } from "@/components/Progress";
import GuideView from "@/components/GuideView";
import Flashcards from "@/components/Flashcards";
import LearnMode from "@/components/LearnMode";
import { QuizSetup, Topics, Tutor, MyNotes, Sources } from "@/components/LectureTabs";

const TABS = [
  ["guide", "Study guide"],
  ["learn", "Learn ✨"],
  ["quiz", "Quiz"],
  ["cards", "Flashcards"],
  ["ask", "Ask my notes"],
  ["topics", "Topic map"],
  ["notes", "My notes"],
  ["sources", "Sources & photos"],
] as const;
type Tab = (typeof TABS)[number][0];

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

/** Which pipeline step the status text describes, and how long that step has been running. */
function ProcessingProgress({ statusText }: { statusText: string }) {
  const step = /quiz|flashcard/i.test(statusText) ? 2 : /guide/i.test(statusText) ? 1 : 0;
  const [stepStartedAt, setStepStartedAt] = useState(() => Date.now());
  useEffect(() => setStepStartedAt(Date.now()), [step]);
  return (
    <StepProgress
      steps={["Reading slides", "Study guide", "Quiz & flashcards"]}
      current={step}
      stepStartedAt={stepStartedAt}
      estimatesMs={[30000, 70000, 110000]}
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
  const [tab, setTab] = useState<Tab>((search.get("tab") as Tab) || "guide");
  const lecture = useLiveQuery(() => db.lectures.get(id), [id]);
  const folders = useLiveQuery(() => db.folders.orderBy("createdAt").toArray(), []);
  const [editing, setEditing] = useState(false);

  if (lecture === undefined) return null;
  if (!lecture) return <p className="text-center text-ink-soft">Lecture not found.</p>;

  if (lecture.status !== "ready") {
    return (
      <div className="card-cute mx-auto max-w-xl rounded-[2rem] p-6 text-center sm:p-9">
        <h1 className="text-2xl text-ink">{lecture.title}</h1>
        {lecture.status === "processing" ? (
          <>
            <div className="mt-6">
              <ProcessingProgress statusText={lecture.statusText || ""} />
            </div>
            <p className="mt-5 text-sm text-ink-soft">Keep Nursely open while it preps your study guide &amp; NCLEX questions. You can look at other pages in the app meanwhile.</p>
            <button onClick={() => retryLecture(id)} className="mt-6 text-xs text-ink-mute underline hover:text-brand-700">
              Stuck? Restart processing
            </button>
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

  return (
    <SourceProvider>
      <div className="page-band mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full border-[1.5px] border-line px-3 py-0.5 text-xs font-extrabold ${courseBadgeClass(lecture.course)}`}>
            {lecture.course}
          </span>
          {lecture.previewMode && (
            <span className="rounded-full border-[1.5px] border-line bg-white px-3 py-0.5 text-xs font-extrabold text-ink">
              ✨ Sample Lecture
            </span>
          )}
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
          <h1 className="mt-2 text-3xl leading-tight text-ink sm:text-4xl" onDoubleClick={() => setEditing(true)}>
            {lecture.title}
          </h1>
        )}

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
        <div className="card-cute flex flex-wrap gap-1.5 rounded-[1.6rem] p-2">
          {TABS.map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`whitespace-nowrap rounded-full border-[1.5px] px-3.5 py-1.5 font-display text-sm font-semibold transition sm:px-4 sm:text-[15px] ${
                tab === k
                  ? "border-brand-500 bg-brand-300 text-ink shadow-sm"
                  : "border-transparent text-ink-soft hover:bg-brand-50 hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <TabBoundary resetKey={tab}>
        {tab === "guide" && <GuideView lecture={lecture} />}
        {tab === "learn" && <LearnMode lecture={lecture} />}
        {tab === "quiz" && <QuizSetup lecture={lecture} />}
        {tab === "cards" && <Flashcards lectureId={id} />}
        {tab === "ask" && <Tutor lecture={lecture} />}
        {tab === "topics" && <Topics lecture={lecture} />}
        {tab === "notes" && <MyNotes lecture={lecture} />}
        {tab === "sources" && <Sources lecture={lecture} />}
      </TabBoundary>
    </SourceProvider>
  );
}
