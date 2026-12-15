"use client";
import { Camera, Upload as UploadIcon } from "lucide-react";
import { StudyToy } from "@/components/StudyArt";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { createLecture, isImage } from "@/lib/client";
import { fileProblem } from "@/lib/uploadParts";
import { lecturesUsed, courseBadgeClass, NURSING_COURSES, useStudentProfile } from "@/lib/plans";
import UpgradeModal from "@/components/UpgradeModal";

const ACCEPT = ".pdf,.pptx,.ppsx,.docx,.txt,.md,image/*";

export default function UploadPage() {
  return (
    <Suspense>
      <Upload />
    </Suspense>
  );
}

function Upload() {
  const router = useRouter();
  const search = useSearchParams();
  const [folderId, setFolderId] = useState(search.get("folder") || "");
  const folders = useLiveQuery(() => db.folders.orderBy("createdAt").toArray(), []);
  const { account, limits, isPro } = useStudentProfile();
  const [files, setFiles] = useState<File[]>([]);
  const [course, setCourse] = useState("Med-Surg");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [previews, setPreviews] = useState<string[]>([]);
  const pickRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const urls = files.map((f) => (isImage(f) ? URL.createObjectURL(f) : ""));
    setPreviews(urls);
    return () => urls.forEach((u) => u && URL.revokeObjectURL(u));
  }, [files]);
  const camRef = useRef<HTMLInputElement>(null);
  const lectureCount = lecturesUsed(account, useLiveQuery(() => db.lectures.toArray(), []) ?? []);
  const customCourses = useLiveQuery(async () => [...new Set((await db.lectures.toArray()).map((l) => l.course))], []);

  // Wait for the account before blocking: until it loads, a Pro student would look Free.
  const atLimit = account.loaded && !isPro && lectureCount >= limits.maxLectures;

  const add = (list: FileList | null) => {
    if (!list) return;
    setError("");
    const selected = Array.from(list);
    const problem = selected.map(fileProblem).find(Boolean);
    if (problem) return setError(problem);
    setFiles((f) => [...f, ...selected]);
  };

  const start = async () => {
    if (!files.length) return;
    if (atLimit) {
      setUpgradeOpen(true);
      return;
    }
    setBusy(true);
    try {
      const id = await createLecture(files, course.trim() || "Med-Surg", title.trim() || undefined, folderId || undefined);
      router.push(`/lecture/${id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="page-intro">
        <h1>Upload a lecture</h1>
        <p className="text-ink-soft">Turn your slides, notes or photos into a nursing study guide, NCLEX quiz and flashcards.</p>
      </div>

      {atLimit && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-300 bg-brand-50 p-4 text-sm">
          <div>
            <div className="font-bold text-brand-900">You&apos;ve used your 1 free lecture on Starter!</div>
            <div className="text-xs text-ink-soft">Upgrade to Future RN Pro to upload slides &amp; photos for all your nursing classes.</div>
          </div>
          <button onClick={() => setUpgradeOpen(true)} className="btn-pink rounded-full px-4 py-2 text-xs font-bold">
            Unlock Pro ✨
          </button>
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          add(e.dataTransfer.files);
        }}
        className={`card-cute rounded-3xl border-2 border-dashed p-8 text-center transition ${
          drag ? "border-brand-500 bg-brand-50" : "border-brand-200"
        }`}
      >
        <StudyToy name="upload" size={88} />
        <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <button onClick={() => pickRef.current?.click()} className="btn-pink w-full rounded-full px-6 py-3 text-sm font-bold sm:w-auto">
            <UploadIcon size={17} className="mr-2 inline" />Choose lecture files
          </button>
          <button
            onClick={() => camRef.current?.click()}
            className="w-full rounded-full btn-soft px-5 py-3 text-sm font-bold text-ink sm:w-auto"
          >
            <Camera size={18} className="mr-2 inline" />Take a photo
          </button>
        </div>
        <p className="mt-3 text-xs text-ink-mute">or drag &amp; drop here · PDF, PPTX, DOCX, TXT, JPG, PNG, screenshots</p>
        <input ref={pickRef} type="file" multiple accept={ACCEPT} hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      </div>

      {files.length > 0 && (
        <ul className="card-cute divide-y divide-brand-100 rounded-2xl">
          {files.map((f, i) => (
            <li key={i} className="flex items-center gap-3 px-4 py-2.5">
              {isImage(f) && previews[i] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previews[i]} alt="" className="h-10 w-10 rounded-xl object-cover" />
              ) : (
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-100 text-xs font-bold uppercase text-brand-700">
                  {f.name.split(".").pop()}
                </span>
              )}
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-brand-900">{f.name}</span>
              <span className="text-xs text-ink-mute">{(f.size / 1024 / 1024).toFixed(1)} MB</span>
              <button onClick={() => setFiles(files.filter((_, j) => j !== i))} className="text-ink-mute hover:text-red-600" aria-label="Remove">
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      <section className="card-cute space-y-5 rounded-3xl p-6">
      {/* Nursing Course Pills */}
      <div className="space-y-2">
        <div className="text-sm font-semibold text-brand-900">Pick your nursing course</div>
        <div className="flex flex-wrap gap-1.5">
          {NURSING_COURSES.map((c) => (
            <button
              type="button"
              key={c}
              onClick={() => setCourse(c)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                course === c ? `${courseBadgeClass(c)} ring-2 ring-brand-400/50` : "border-brand-100 bg-white text-ink-soft hover:bg-brand-50"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium text-ink-soft">Course name</span>
          <input
            list="courses"
            value={course}
            onChange={(e) => setCourse(e.target.value)}
            placeholder="e.g. Pharmacology"
            className="mt-1 w-full rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm"
          />
          <datalist id="courses">{customCourses?.map((c) => <option key={c} value={c} />)}</datalist>
        </label>
        <label className="block">
          <span className="text-sm font-medium text-ink-soft">Lecture title <span className="text-ink-mute">(optional)</span></span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Auto-named from your slides"
            className="mt-1 w-full rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm"
          />
        </label>
      </div>

      {!!folders?.length && (
        <label className="block">
          <span className="text-sm font-medium text-ink-soft">Class folder <span className="text-ink-mute">(optional)</span></span>
          <select
            value={folderId}
            onChange={(e) => setFolderId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">No folder</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>📁 {f.name}</option>
            ))}
          </select>
        </label>
      )}

      {account.loaded && (
        <p className="text-xs text-ink-soft">
          {isPro ? "Future RN Pro" : `Starter plan · ${Math.min(lectureCount, limits.maxLectures)} of ${limits.maxLectures} free lecture used`}
        </p>
      )}
      </section>
      {error && <p className="rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</p>}

      <button
        disabled={!files.length || busy}
        onClick={start}
        className="btn-pink w-full rounded-full py-3.5 text-sm font-bold disabled:opacity-40"
      >
        {busy ? "Preparing your nursing studio…" : "Build my study materials"}
      </button>
      <p className="text-center text-xs text-ink-mute">
        Reading your lecture, meds, and diagrams takes about 1–2 minutes. Keep this tab open while Nursely builds your study studio.
      </p>

      {upgradeOpen && <UpgradeModal feature="more_lectures" onClose={() => setUpgradeOpen(false)} />}
    </div>
  );
}
