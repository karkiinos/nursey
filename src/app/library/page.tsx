"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db, seedSampleLecture } from "@/lib/db";
import { createLecture } from "@/lib/client";
import { courseBadgeClass, NURSING_COURSES, useStudentProfile } from "@/lib/plans";
import UpgradeModal from "@/components/UpgradeModal";

const ACCEPT = ".pdf,.pptx,.ppsx,.docx,.txt,.md,image/*";

const FEATURES_LIST = [
  { icon: "📖", title: "Study Guides", desc: "Your lecture, organized to read in one sitting (meds, labs & red flags)" },
  { icon: "✅", title: "Practice Quizzes", desc: "NCLEX-style MC & SATA questions from your own lecture" },
  { icon: "🌸", title: "Learn", badge: "BETA", desc: "Your lecture, taught one clinical topic at a time" },
  { icon: "🎀", title: "Flashcards", desc: "Key terms, meds, and lab ranges, auto-generated" },
  { icon: "💬", title: "Ask My Notes", desc: "Chat with your slides like a clinical instructor" },
];

export default function LibraryPage() {
  const router = useRouter();
  const { limits, isPro } = useStudentProfile();
  const lectures = useLiveQuery(() => db.lectures.orderBy("createdAt").reverse().toArray(), []);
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

  if (!lectures) return null;

  const atLimit = !isPro && lectures.length >= limits.maxLectures;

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

  const loadSample = async () => {
    setSeeding(true);
    const id = await seedSampleLecture();
    router.push(`/lecture/${id}`);
  };

  const courses = new Map<string, typeof lectures>();
  for (const l of lectures) courses.set(l.course, [...(courses.get(l.course) || []), l]);

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-brand-950 sm:text-4xl">Library</h1>
          <p className="mt-0.5 text-sm text-[#7a5467]">
            Upload a lecture and get a nursing study guide, NCLEX quiz and flashcards from it.
          </p>
        </div>

        {lectures.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPasteOpen(true)}
              className="rounded-full border border-brand-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#6b4658] hover:bg-brand-50"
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
        <div className="mx-auto max-w-xl space-y-6 pt-2">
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
            className={`rounded-3xl border-2 border-dashed px-6 py-12 text-center transition ${
              drag ? "border-brand-500 bg-brand-50" : "border-brand-200/90 bg-white/75"
            }`}
          >
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-2xl text-brand-600">
              ☁️
            </div>
            <h2 className="font-display mt-4 text-2xl font-bold text-brand-950">Upload your first lecture</h2>
            <p className="mt-1.5 text-xs text-[#7a5467]">
              PDF, PowerPoint, Word, Keynote, Pages, photos or text · up to 50 MB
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

          <div className="space-y-2 text-center text-xs font-bold text-brand-700">
            <div>
              <button type="button" onClick={() => setPasteOpen(true)} className="hover:underline">
                Paste text instead (no slides or images)
              </button>
            </div>
            <div>
              <button type="button" disabled={seeding} onClick={loadSample} className="hover:underline disabled:opacity-50">
                {seeding ? "Loading Cardiac Pharm sample…" : "No file handy? Try a sample"}
              </button>
            </div>
          </div>

          <ul className="mx-auto max-w-md space-y-4 pt-4">
            {FEATURES_LIST.map((f) => (
              <li key={f.title} className="flex items-start gap-3.5">
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white text-base shadow-xs ring-1 ring-brand-100">
                  {f.icon}
                </span>
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold text-brand-950">
                    <span>{f.title}</span>
                    {f.badge && (
                      <span className="rounded-md bg-brand-100 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-brand-700">
                        {f.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#7a5467]">{f.desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        /* Populated Library with Course Groups + Compact Dropzone */
        <div className="space-y-7">
          {[...courses.entries()].map(([course, list]) => (
            <section key={course}>
              <div className="mb-3 flex items-center gap-2">
                <span className={`rounded-full border px-3 py-0.5 text-xs font-bold ${courseBadgeClass(course)}`}>
                  {course}
                </span>
                <span className="text-xs text-[#9e7a8c]">{list.length} lecture{list.length === 1 ? "" : "s"}</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {list.map((l) => (
                  <Link
                    key={l.id}
                    href={`/lecture/${l.id}`}
                    className="card-cute group rounded-3xl p-5 transition hover:border-brand-300 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold leading-snug text-brand-950 group-hover:text-brand-700">{l.title}</div>
                      {l.previewMode && (
                        <span className="shrink-0 rounded-full bg-lavender-100 px-2 py-0.5 text-[10px] font-bold text-lavender-700">
                          Preview
                        </span>
                      )}
                    </div>
                    <div className="mt-2 text-xs text-[#7a5467]">
                      {l.status === "processing" ? (
                        <span className="font-semibold text-amber-700">⏳ {l.statusText || "Processing…"}</span>
                      ) : l.status === "error" ? (
                        <span className="font-semibold text-rose-600">⚠ {l.statusText}</span>
                      ) : (
                        <>
                          🩺 {qCounts?.[l.id] || 0} NCLEX Qs · {new Date(l.createdAt).toLocaleDateString()}
                        </>
                      )}
                    </div>
                  </Link>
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
            <div className="text-xs text-[#6b4658]">
              <strong className="text-brand-950">Drop another lecture here</strong> · PDF, PPTX, DOCX, photos or{" "}
              <button type="button" onClick={() => setPasteOpen(true)} className="font-bold text-brand-700 underline">
                paste text
              </button>
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="rounded-full border border-brand-300 bg-white px-4 py-1.5 text-xs font-bold text-brand-700 hover:bg-brand-50"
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
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#331022]/40 p-4 backdrop-blur-xs" onClick={() => setPasteOpen(false)}>
          <form
            onSubmit={submitPaste}
            onClick={(e) => e.stopPropagation()}
            className="card-cute w-full max-w-lg space-y-4 rounded-3xl p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-brand-950">Paste lecture notes</h2>
              <button type="button" onClick={() => setPasteOpen(false)} className="text-[#8a6578] hover:text-brand-900">✕</button>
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
              <button type="button" onClick={() => setPasteOpen(false)} className="rounded-full border border-brand-200 px-4 py-2 text-xs font-semibold text-[#6b4658]">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="btn-pink rounded-full px-5 py-2 text-xs font-bold">
                {busy ? "Creating…" : "Create lecture ✨"}
              </button>
            </div>
          </form>
        </div>
      )}

      {upgradeOpen && <UpgradeModal feature="more_lectures" onClose={() => setUpgradeOpen(false)} />}
    </div>
  );
}
