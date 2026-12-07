"use client";
import { Component, Suspense, use, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db, deleteLecture } from "@/lib/db";
import { retryLecture } from "@/lib/client";
import { courseBadgeClass } from "@/lib/plans";
import { SourceProvider } from "@/components/Source";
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
  const [editing, setEditing] = useState(false);

  if (lecture === undefined) return null;
  if (!lecture) return <p className="text-center text-[#6b4658]">Lecture not found.</p>;

  if (lecture.status !== "ready") {
    return (
      <div className="card-cute mx-auto max-w-lg rounded-3xl p-8 text-center">
        <h1 className="text-xl font-extrabold text-brand-900">{lecture.title}</h1>
        {lecture.status === "processing" ? (
          <>
            <div className="mx-auto mt-6 h-10 w-10 animate-spin rounded-full border-4 border-brand-100 border-t-brand-600" />
            <p className="mt-4 font-medium text-brand-900">{lecture.statusText}</p>
            <p className="mt-1 text-sm text-[#7a5467]">Keep this tab open while Nursey preps your study guide &amp; NCLEX questions.</p>
            <button onClick={() => retryLecture(id)} className="mt-6 text-xs text-[#9e7a8c] underline hover:text-brand-700">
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
      <div className="mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${courseBadgeClass(lecture.course)}`}>
            {lecture.course}
          </span>
          {lecture.previewMode && (
            <span className="rounded-full bg-lavender-100 px-2.5 py-0.5 text-xs font-semibold text-lavender-700">
              ✨ Sample Lecture
            </span>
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
          <h1 className="mt-1.5 text-2xl font-extrabold leading-tight text-brand-900" onDoubleClick={() => setEditing(true)}>
            {lecture.title}
          </h1>
        )}

        <div className="mt-1.5 flex gap-3 text-xs text-[#9e7a8c]">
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
        <div className="flex flex-wrap gap-1 rounded-2xl border border-brand-200/70 bg-white/85 p-1.5 shadow-xs">
          {TABS.map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition sm:px-3.5 sm:text-sm ${
                tab === k
                  ? "bg-brand-600 text-white shadow-xs"
                  : "text-[#6b4658] hover:bg-brand-50 hover:text-brand-700"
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
