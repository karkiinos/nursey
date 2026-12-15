"use client";
import StudyDialog from "@/components/StudyDialog";
import StudyBear from "@/components/StudyBear";
import { useRef, useState } from "react";
import { FolderPlus, ArrowUpRight } from "lucide-react";
import { StudyToy } from "@/components/StudyArt";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { createFolder, db, moveLecture, seedSampleLecture } from "@/lib/db";
import { createLecture } from "@/lib/client";
import { lecturesUsed, courseBadgeClass, NURSING_COURSES, useStudentProfile } from "@/lib/plans";
import UpgradeModal from "@/components/UpgradeModal";

const ACCEPT = ".pdf,.pptx,.ppsx,.docx,.txt,.md,image/*";

const FEATURES_LIST = [
  { icon: "notes" as const, title: "Study Guides", desc: "Your lecture, organized to read in one sitting (meds, labs & red flags)" },
  { icon: "quiz" as const, title: "Practice Quizzes", desc: "NCLEX-style MC & SATA questions from your own lecture" },
  { icon: "books" as const, title: "Learn", badge: "BETA", desc: "Your lecture, taught one clinical topic at a time" },
  { icon: "cards" as const, title: "Flashcards", desc: "Key terms, meds, and lab ranges, auto-generated" },
  { icon: "chat" as const, title: "Ask My Notes", desc: "Chat with your slides like a clinical instructor" },
];

export default function LibraryPage() {
  const router = useRouter();
  const { account, limits, isPro } = useStudentProfile();
  const lectures = useLiveQuery(() => db.lectures.orderBy("createdAt").reverse().toArray(), []);
  const folders = useLiveQuery(() => db.folders.orderBy("createdAt").toArray(), []);
  const qCounts = useLiveQuery(async () => {
    const m: Record<string, number> = {};
    await db.questions.each((q) => (m[q.lectureId] = (m[q.lectureId] || 0) + (q.flagged ? 0 : 1)));
    return m;
  }, []);

  const fileRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteCourse, setPasteCourse] = useState<string>("Med-Surg");
  const [pasteText, setPasteText] = useState("");
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [folderFormOpen, setFolderFormOpen] = useState(false);
  const [folderName, setFolderName] = useState("");

  if (!lectures || !folders) return null;

  const atLimit = !isPro && lecturesUsed(account, lectures) >= limits.maxLectures;

  const handleFiles = async (list: FileList | null) => {
    if (!list?.length) return;
    if (atLimit) {
      setUpgradeOpen(true);
      return;
    }
    setBusy(true);
    try {
      const id = await createLecture(Array.from(list), "Med-Surg");
      router.push(`/lecture/${id}`);
    } catch (e) {
      alert((e as Error).message);
      setBusy(false);
    }
  };

  const submitPaste = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteText.trim()) return;
    if (atLimit) {
      setPasteOpen(false);
      setUpgradeOpen(true);
      return;
    }
    setBusy(true);
    try {
      const file = new File([pasteText.trim()], `${pasteTitle.trim() || "Pasted nursing notes"}.txt`, { type: "text/plain" });
      const id = await createLecture([file], pasteCourse, pasteTitle.trim() || undefined);
      setPasteOpen(false);
      router.push(`/lecture/${id}`);
    } catch (err) {
      alert((err as Error).message);
      setBusy(false);
    }
  };

  const newFolder = () => setFolderFormOpen(true);
  const submitFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) return;
    const id = await createFolder(folderName);
    setFolderName("");
    setFolderFormOpen(false);
    router.push(`/folder/${id}`);
  };

  const loadSample = async () => {
    setSeeding(true);
    const id = await seedSampleLecture();
    router.push(`/lecture/${id}`);
  };

  // Lectures already in a folder live on the folder card; the rest stay grouped by course.
  const folderIds = new Set(folders.map((f) => f.id));
  const loose = lectures.filter((l) => !l.folderId || !folderIds.has(l.folderId));
  const inFolder = (fid: string) => lectures.filter((l) => l.folderId === fid);
  const courses = new Map<string, typeof lectures>();
  for (const l of loose) courses.set(l.course, [...(courses.get(l.course) || []), l]);

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      {/* Header */}
      <div className="page-intro flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-extrabold text-ink sm:text-4xl">Library</h1>
          <p className="mt-0.5 text-sm text-ink-soft">
            {lectures.length ? "Your lectures, guides and practice materials." : "Turn your class materials into a study guide, quiz and flashcards."}
          </p>
        </div>

        {lectures.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={newFolder} className="rounded-full btn-soft px-3.5 py-2 text-xs font-bold text-ink">
              <FolderPlus className="mr-1 inline" size={17} /> New folder
            </button>
            <button
              type="button"
              onClick={() => setPasteOpen(true)}
              className="rounded-full btn-soft px-3.5 py-2 text-xs font-bold text-ink"
            >
              Paste text
            </button>
            <Link href="/upload" className="btn-pink rounded-full px-4 py-2 text-xs font-bold">
              + Upload lecture
            </Link>
          </div>
        )}
      </div>

      {lectures.length === 0 ? (
        /* Signature Centered Empty Dropzone + Feature List */
        <div className="library-setup">
          <div>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={`library-drop rounded-3xl border-2 border-dashed px-6 py-10 text-center transition ${
              drag ? "border-brand-500 bg-brand-50" : "border-brand-200/90 bg-white/75"
            }`}
          >
            <StudyBear reading className="mx-auto w-40" />
            <h2 className="font-display mt-4 text-2xl font-extrabold text-ink">Upload your first lecture</h2>
            <p className="mt-1.5 text-xs text-ink-soft">
              Drop a PDF, PowerPoint, Word file, photo or text file here.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="btn-pink mt-5 rounded-full px-6 py-2.5 text-sm font-bold disabled:opacity-50"
            >
              {busy ? "Uploading…" : "Choose a file"}
            </button>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept={ACCEPT}
              hidden
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>

          <div className="mt-5 flex flex-wrap justify-center gap-4 text-sm font-semibold text-brand-700">
            <div>
              <button type="button" onClick={() => setPasteOpen(true)} className="hover:underline">
                Paste text instead
              </button>
            </div>
            <div>
              <button type="button" disabled={seeding} onClick={loadSample} className="hover:underline disabled:opacity-50">
                {seeding ? "Loading Cardiac Pharm sample…" : "Try a sample lecture"}
              </button>
            </div>
          </div>

          </div>
          <ul className="space-y-5">
            {FEATURES_LIST.map((f) => (
              <li key={f.title} className="flex items-start gap-3.5">
                <StudyToy name={f.icon} size={48} />
                <div>
                  <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
                    <span>{f.title}</span>
                    {f.badge && (
                      <span className="rounded-md bg-brand-100 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-brand-700">
                        {f.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-ink-soft">{f.desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        /* Populated Library with Course Groups + Compact Dropzone */
        <div className="space-y-7">
          {folderFormOpen && (
            <form onSubmit={submitFolder} className="card-cute pastel-butter flex flex-wrap items-center gap-2 rounded-3xl p-4">
              <input
                autoFocus
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                placeholder="Name your class, e.g. NURS 210 Med-Surg II"
                aria-label="Folder name"
                className="min-w-0 flex-1 px-3 py-2 text-sm"
              />
              <button type="submit" disabled={!folderName.trim()} className="btn-pink rounded-full px-4 py-2 text-xs font-bold">
                Create folder
              </button>
              <button type="button" onClick={() => setFolderFormOpen(false)} className="text-xs font-bold text-ink-mute hover:text-ink">
                Cancel
              </button>
            </form>
          )}

          {folders.length > 0 && (
            <section>
              <div className="mb-3 flex items-center gap-2">
                <span className="font-display text-lg font-bold text-ink">Class folders</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {folders.map((f) => {
                  const list = inFolder(f.id);
                  return (
                    <Link key={f.id} href={`/folder/${f.id}`} className="card-cute group rounded-3xl p-5">
                      <div className="font-display text-lg font-bold leading-snug text-ink"><StudyToy name="books" size={36} /> {f.name}</div>
                      <div className="mt-1 text-xs font-bold text-ink-soft">
                        {list.length} lecture{list.length === 1 ? "" : "s"} · class quiz, guide &amp; flashcards
                      </div>
                      {list.length > 0 && (
                        <div className="mt-2 truncate text-xs text-ink-mute">{list.map((l) => l.title).join(" · ")}</div>
                      )}
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {folders.length === 0 && lectures.length > 1 && !folderFormOpen && (
            <button
              type="button"
              onClick={newFolder}
              className="w-full rounded-3xl border-2 border-dashed border-brand-200 bg-white/60 px-5 py-4 text-left text-xs text-ink-soft hover:border-brand-400"
            >
              <strong className="text-brand-950">Group lectures into a class folder</strong> · then quiz, make a study guide or flashcards from the whole class at once
            </button>
          )}

          {loose.length > 0 && folders.length > 0 && (
            <div className="font-display text-lg font-bold text-ink">Not in a folder</div>
          )}

          {[...courses.entries()].map(([course, list]) => (
            <section key={course}>
              <div className="mb-3 flex items-center gap-2">
                <span className={`rounded-full border px-3 py-0.5 text-xs font-bold ${courseBadgeClass(course)}`}>
                  {course}
                </span>
                <span className="text-xs text-ink-mute">{list.length} lecture{list.length === 1 ? "" : "s"}</span>
              </div>
              <div className="card-cute divide-y divide-line rounded-3xl">
                {list.map((l) => (
                  <div key={l.id} className="library-item group rounded-3xl p-5">
                    <Link href={`/lecture/${l.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                      <StudyToy name="notes" size={45} />
                      <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold leading-snug text-brand-950 group-hover:text-brand-700">{l.title}</div>
                        {l.previewMode && (
                          <span className="shrink-0 rounded-full bg-lavender-100 px-2 py-0.5 text-[10px] font-bold text-lavender-700">
                            Preview
                          </span>
                        )}
                      </div>
                      <div className="mt-2 text-xs text-ink-soft">
                        {l.status === "processing" ? (
                          <span className="font-semibold text-amber-700">⏳ {l.statusText || "Processing…"}</span>
                        ) : l.status === "error" ? (
                          <span className="font-semibold text-rose-600">⚠ {l.statusText}</span>
                        ) : (
                          <>
                            {qCounts?.[l.id] || 0} NCLEX questions · {new Date(l.createdAt).toLocaleDateString()}
                          </>
                        )}
                      </div>
                      </div>
                      <ArrowUpRight size={18} className="shrink-0 text-brand-600" />
                    </Link>
                    {folders.length > 0 && (
                      <select
                        aria-label={`Move ${l.title} to a folder`}
                        value=""
                        onChange={(e) => moveLecture(l.id, e.target.value)}
                        className="!rounded-full px-3 py-2 text-xs font-bold text-ink-soft"
                      >
                        <option value="" disabled>Move to folder…</option>
                        {folders.map((f) => (
                          <option key={f.id} value={f.id}>{f.name}</option>
                        ))}
                      </select>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={`flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-dashed px-5 py-4 transition ${
              drag ? "border-brand-500 bg-brand-50" : "border-brand-200/80 bg-white/60"
            }`}
          >
            <div className="text-xs text-ink-soft">
              <strong className="text-brand-950">Drop another lecture here</strong> · PDF, PPTX, DOCX, photos or{" "}
              <button type="button" onClick={() => setPasteOpen(true)} className="font-bold text-brand-700 underline">
                paste text
              </button>
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="rounded-full btn-soft px-4 py-1.5 text-xs font-bold text-ink"
            >
              Choose a file
            </button>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept={ACCEPT}
              hidden
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
        </div>
      )}

      {/* Paste Text Modal */}
      {pasteOpen && (
        <StudyDialog label="Paste lecture notes" onClose={() => setPasteOpen(false)}>
          <form
            onSubmit={submitPaste}
            className="card-cute w-full max-w-lg space-y-4 rounded-3xl p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold text-ink">Paste lecture notes</h2>
              <button type="button" onClick={() => setPasteOpen(false)} className="text-ink-mute hover:text-brand-900" aria-label="Close">✕</button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={pasteTitle}
                onChange={(e) => setPasteTitle(e.target.value)}
                placeholder="Lecture title (e.g. Shock & Sepsis)"
                className="rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm"
              />
              <select
                value={pasteCourse}
                onChange={(e) => setPasteCourse(e.target.value)}
                className="rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm"
              >
                {NURSING_COURSES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <textarea
              required
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Paste your lecture outline, textbook summary, or class notes here…"
              className="h-44 w-full rounded-2xl border border-brand-200 bg-white p-3.5 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPasteOpen(false)} className="rounded-full border border-brand-200 px-4 py-2 text-xs font-semibold text-ink-soft">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="btn-pink rounded-full px-5 py-2 text-xs font-bold">
                {busy ? "Creating…" : "Create lecture ✨"}
              </button>
            </div>
          </form>
        </StudyDialog>
      )}

      {upgradeOpen && <UpgradeModal feature="more_lectures" onClose={() => setUpgradeOpen(false)} />}
    </div>
  );
}
