"use client";
import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db, deleteFolder, moveLecture, type Folder, type Lecture } from "@/lib/db";
import { isWritingFolderGuide, writeFolderGuide } from "@/lib/client";
import { useLiveText } from "@/lib/jobs";
import { useKept } from "@/lib/kept";
import { startExamReview, startMissed } from "@/lib/study";
import { courseBadgeClass } from "@/lib/plans";
import { ProGate } from "@/components/Paywall";
import { Md, SourceProvider } from "@/components/Source";
import { EstimatedProgress } from "@/components/Progress";
import ExamChoice, { PRACTICE, toExam } from "@/components/ExamChoice";
import Flashcards from "@/components/Flashcards";
import { InProgressQuizzes, QuizSetup } from "@/components/LectureTabs";

const TABS = [
  ["quiz", "Class quiz"],
  ["guide", "Class study guide"],
  ["cards", "Flashcards"],
] as const;
type Tab = (typeof TABS)[number][0];

export default function FolderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <Suspense>
      <FolderView id={id} />
    </Suspense>
  );
}

function FolderView({ id }: { id: string }) {
  const router = useRouter();
  const search = useSearchParams();
  // An unknown ?tab= (old or mistyped link) opens the class quiz instead of a blank page.
  const [tab, setTab] = useKept<Tab>(`nursely_tab:${id}`, TABS.find(([k]) => k === search.get("tab"))?.[0] ?? "quiz");
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const folder = useLiveQuery(() => db.folders.get(id), [id]);
  const lectures = useLiveQuery(async () => (await db.lectures.where({ folderId: id }).toArray()).sort((a, b) => a.createdAt - b.createdAt), [id]);

  if (folder === undefined || lectures === undefined) return null;
  if (!folder) return <p className="text-center text-ink-soft">Folder not found. <Link href="/library" className="font-bold text-brand-700 underline">Back to Library</Link></p>;

  const ready = lectures.filter((l) => l.status === "ready");

  return (
    <SourceProvider>
      <div className="page-band mb-6">
        <Link href="/library" className="text-xs font-bold text-ink/70 hover:text-brand-700">
          ← Library
        </Link>
        {editing ? (
          <input
            autoFocus
            defaultValue={folder.name}
            onBlur={async (e) => {
              await db.folders.update(id, { name: e.target.value.trim() || folder.name });
              setEditing(false);
            }}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            className="mt-1 w-full rounded-xl border border-brand-300 bg-white px-3 py-1 text-2xl font-extrabold text-brand-900"
          />
        ) : (
          <h1 className="mt-1 text-3xl leading-tight text-ink sm:text-4xl" onDoubleClick={() => setEditing(true)}>
            {folder.name}
          </h1>
        )}
        <div className="mt-2 flex flex-wrap gap-3 text-xs font-bold text-ink/70">
          <span>
            {lectures.length} lecture{lectures.length === 1 ? "" : "s"}
          </span>
          <button onClick={() => setEditing(true)} className="hover:text-brand-700">
            Rename
          </button>
          <button
            onClick={async () => {
              if (confirm(`Delete the folder "${folder.name}"? Its lectures stay in your library.`)) {
                await deleteFolder(id);
                router.push("/library");
              }
            }}
            className="hover:text-red-600"
          >
            Delete folder
          </button>
        </div>
      </div>

      {/* Lectures in this folder */}
      <section className="card-cute mb-6 rounded-3xl p-4 sm:p-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-ink">Lectures in this class</h2>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setAdding(!adding)} className="btn-soft rounded-full px-3.5 py-1.5 text-xs font-bold">
              {adding ? "Done" : "+ Add lectures"}
            </button>
            <Link href={`/upload?folder=${id}`} className="btn-pink rounded-full px-3.5 py-1.5 text-xs font-bold">
              Upload into this folder
            </Link>
          </div>
        </div>
        {adding && <AddLectures folderId={id} />}
        {!lectures.length && !adding && (
          <p className="py-3 text-sm text-ink-soft">
            No lectures yet. Tap <strong>+ Add lectures</strong> to put lectures from your library in here, or upload a new one.
          </p>
        )}
        <ul className="divide-y divide-brand-100">
          {lectures.map((l) => (
            <li key={l.id} className="flex items-center gap-3 py-2">
              <Link href={`/lecture/${l.id}`} className="min-w-0 flex-1 truncate text-sm font-bold text-brand-900 hover:text-brand-700">
                {l.title}
              </Link>
              {l.status !== "ready" && <span className="text-xs font-semibold text-amber-700">⏳ still processing</span>}
              {l.status === "ready" && (
                <Link
                  href={`/lecture/${l.id}?tab=quiz`}
                  title="Quiz just this lecture (pick topics too)"
                  className="rounded-full border border-brand-200 px-2.5 py-0.5 text-[11px] font-bold text-brand-700 hover:bg-brand-50"
                >
                  Quiz
                </Link>
              )}
              <span className={`hidden rounded-full border px-2 py-0.5 text-[10px] font-bold sm:inline ${courseBadgeClass(l.course)}`}>{l.course}</span>
              <button
                onClick={() => moveLecture(l.id, undefined)}
                title="Take out of this folder (the lecture stays in your library)"
                className="text-xs font-bold text-ink-mute hover:text-red-600"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      </section>

      <ProGate feature="folders">
      <div className="mb-5">
        <div className="card-cute flex flex-wrap gap-1.5 rounded-[1.6rem] p-2">
          {TABS.map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`whitespace-nowrap rounded-full border-[1.5px] px-3.5 py-1.5 font-display text-sm font-semibold transition sm:px-4 sm:text-[15px] ${
                tab === k
                  ? "border-transparent bg-brand-100 text-brand-700"
                  : "border-transparent text-ink-soft hover:bg-brand-50 hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {!ready.length ? (
        <div className="card-cute rounded-3xl p-6 text-center text-sm text-ink-soft">
          Add a finished lecture to this folder to make class quizzes, a class study guide and flashcards.
        </div>
      ) : (
        <>
          {tab === "quiz" && <ClassQuiz folder={folder} lectures={ready} />}
          {tab === "guide" && <ClassGuide folder={folder} lectures={ready} />}
          {tab === "cards" && <Flashcards lectureIds={ready.map((l) => l.id)} title={folder.name} href={`/folder/${id}?tab=cards`} />}
        </>
      )}
      </ProGate>
    </SourceProvider>
  );
}

/** Checklist of library lectures that aren't in this folder yet. */
function AddLectures({ folderId }: { folderId: string }) {
  const others = useLiveQuery(
    async () => (await db.lectures.orderBy("createdAt").reverse().toArray()).filter((l) => l.folderId !== folderId),
    [folderId],
  );
  const folders = useLiveQuery(() => db.folders.toArray(), []);
  if (!others || !folders) return null;
  if (!others.length) return <p className="py-2 text-sm text-ink-soft">Every lecture in your library is already in this folder.</p>;
  const folderName = (fid?: string) => folders.find((f) => f.id === fid)?.name;
  return (
    <div className="mb-3 rounded-2xl bg-brand-50/70 p-2">
      {others.map((l) => (
        <button
          key={l.id}
          onClick={() => moveLecture(l.id, folderId)}
          className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-white"
        >
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border-[1.5px] border-line text-sm font-extrabold text-ink">+</span>
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-brand-900">{l.title}</span>
          {l.folderId && <span className="text-[11px] text-ink-mute">now in {folderName(l.folderId)}</span>}
        </button>
      ))}
    </div>
  );
}

function ClassQuiz({ folder, lectures }: { folder: Folder; lectures: Lecture[] }) {
  // "class" = one mixed quiz across lectures; "one" = the full single-lecture builder (topics, focus, SATA).
  const [mode, setMode] = useState<"class" | "one">("class");
  const [pick, setPick] = useState(lectures[0]?.id ?? "");
  const picked = lectures.find((l) => l.id === pick) ?? lectures[0];
  const switcher = (
    <div className="mx-auto mb-4 flex max-w-2xl rounded-full border border-brand-200 bg-white p-1 text-sm font-bold">
      {([
        ["class", "Whole class"],
        ["one", "One lecture / topic"],
      ] as const).map(([k, label]) => (
        <button
          key={k}
          onClick={() => setMode(k)}
          className={`flex-1 rounded-full py-2 transition ${mode === k ? "bg-ink text-white" : "text-brand-900 hover:bg-brand-50"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
  if (mode === "one" && picked) {
    return (
      <div>
        {switcher}
        <label className="mx-auto mb-4 flex max-w-2xl items-center gap-3 text-sm font-semibold text-brand-900">
          Lecture
          <select
            value={picked.id}
            onChange={(e) => setPick(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm font-medium"
          >
            {lectures.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </select>
        </label>
        <QuizSetup key={picked.id} lecture={picked} />
      </div>
    );
  }
  return (
    <div>
      {switcher}
      <WholeClassQuiz folder={folder} lectures={lectures} />
    </div>
  );
}

function WholeClassQuiz({ folder, lectures }: { folder: Folder; lectures: Lecture[] }) {
  const router = useRouter();
  const [count, setCount] = useState(25);
  // Lectures she unticked; everything else in the folder (including ones added later) is in.
  const [skipped, setSkipped] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const ids = lectures.map((l) => l.id).filter((id) => !skipped.includes(id));
  const [mode, setMode] = useState(PRACTICE);
  const unfinished = useLiveQuery(
    async () => (await db.attempts.filter((a) => !a.finishedAt && a.folderId === folder.id).toArray()).sort((a, b) => b.startedAt - a.startedAt),
    [folder.id],
  );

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
    <div className="mx-auto max-w-2xl space-y-4">
    {!!unfinished?.length && <InProgressQuizzes attempts={unfinished} />}
    <div className="card-cute space-y-4 rounded-3xl p-5">
      <div>
        <h2 className="font-display text-xl font-bold text-ink">Quiz the whole class</h2>
        <p className="text-sm text-ink-soft">One mixed NCLEX-style quiz spread across the lectures you tick, with questions you haven&apos;t seen or missed first.</p>
      </div>
      <div className="rounded-2xl bg-brand-50/70 p-2">
        {lectures.map((l) => (
          <label key={l.id} className="flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-1.5 hover:bg-white">
            <input
              type="checkbox"
              className="h-4 w-4 accent-brand-600"
              checked={!skipped.includes(l.id)}
              onChange={() => setSkipped(skipped.includes(l.id) ? skipped.filter((p) => p !== l.id) : [...skipped, l.id])}
            />
            <span className="text-sm font-medium text-brand-900">{l.title}</span>
          </label>
        ))}
      </div>
      <div>
        <div className="mb-2 text-sm font-semibold text-brand-900">Number of questions</div>
        <div className="flex gap-2">
          {[10, 25, 50, 75].map((n) => (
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
      <ExamChoice value={mode} onChange={setMode} count={count} />
      {err && <p className="text-sm text-rose-600">{err}</p>}
      <button
        disabled={!ids.length || !!busy}
        onClick={() => go("quiz", () => startExamReview(ids, count, `${folder.name} · class ${mode.exam ? "exam" : "quiz"}`, folder.id, toExam(mode, count)))}
        className="btn-pink w-full rounded-full py-3 text-sm font-bold disabled:opacity-40"
      >
        {busy === "quiz" ? "Opening your class quiz…" : `Start ${count}-question class ${mode.exam ? "exam" : "quiz ✨"}`}
      </button>
      <button
        disabled={!ids.length || !!busy}
        onClick={() => go("missed", () => startMissed(ids, undefined, folder.id))}
        className="w-full rounded-full btn-soft py-2.5 text-sm font-bold text-ink disabled:opacity-40"
      >
        Only questions I&apos;ve missed in this class
      </button>
    </div>
    </div>
  );
}

function ClassGuide({ folder, lectures }: { folder: Folder; lectures: Lecture[] }) {
  const status = folder.guideStatus;
  const text = useLiveText(`folderguide:${folder.id}`) ?? (folder.guide || "");
  const writing = status === "writing";
  useEffect(() => {
    if (writing && !isWritingFolderGuide(folder.id)) void writeFolderGuide(folder.id);
  }, [writing, folder.id]);

  const newSince = folder.guideLectureIds
    ? lectures.filter((l) => !folder.guideLectureIds!.includes(l.id)).length
    : 0;

  if (!text && !writing) {
    return (
      <div className="card-cute pastel-lav rounded-[1.75rem] p-6 text-center sm:p-8">
        <div className="text-4xl">📚</div>
        <h2 className="mt-2 text-2xl text-ink">Class study guide</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">
          One guide across all {lectures.length} lecture{lectures.length === 1 ? "" : "s"} in this folder, grouped by theme, with the things that are easy to mix up between
          lectures and a self-check at the end. Takes a few minutes; it writes itself on screen.
        </p>
        {status === "error" && <p className="mx-auto mt-3 max-w-md rounded-2xl bg-peach px-4 py-2 text-sm text-ink">{folder.guideError}</p>}
        <button onClick={() => void writeFolderGuide(folder.id)} className="btn-pink mt-5 rounded-full px-6 py-3 text-sm">
          {status === "error" ? "Try again" : "Write my class study guide ✨"}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {writing && (
        <div className="card-cute pastel-butter rounded-[1.5rem] p-4 sm:p-5">
          <EstimatedProgress
            compact
            startedAt={folder.guideStartedAt || Date.now()}
            estimateMs={180000}
            messages={["Reading every lecture in the class…", "Grouping by theme…", "Connecting lectures…", "Finding easy mix-ups…", "Writing the self-check…"]}
          />
        </div>
      )}
      {status === "error" && (
        <div className="card-cute pastel-peach flex flex-wrap items-center gap-3 rounded-[1.5rem] p-4 text-sm text-ink">
          <span className="flex-1">The guide stopped partway: {folder.guideError}</span>
          <button onClick={() => void writeFolderGuide(folder.id)} className="btn-pink rounded-full px-4 py-2 text-xs">
            Try again
          </button>
        </div>
      )}
      {status === "done" && newSince > 0 && (
        <div className="card-cute pastel-sky flex flex-wrap items-center gap-3 rounded-[1.5rem] p-4 text-sm text-ink">
          <span className="flex-1">
            {newSince} lecture{newSince === 1 ? " was" : "s were"} added since this guide was written.
          </span>
          <button onClick={() => void writeFolderGuide(folder.id)} className="btn-pink rounded-full px-4 py-2 text-xs">
            Rewrite to include {newSince === 1 ? "it" : "them"}
          </button>
        </div>
      )}
      <article className={`card-cute rounded-[1.75rem] p-5 sm:p-8 ${writing ? "writing-caret" : ""}`}>
        <Md>{text}</Md>
      </article>
      {status === "done" && (
        <div className="text-center">
          <button
            onClick={() => {
              if (confirm("Rewrite the class study guide from scratch?")) void writeFolderGuide(folder.id);
            }}
            className="text-xs font-bold text-ink-mute underline hover:text-ink"
          >
            Rewrite class guide
          </button>
        </div>
      )}
    </div>
  );
}
