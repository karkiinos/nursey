"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db, seedSampleLecture, uid } from "@/lib/db";
import { startExamReview } from "@/lib/study";
import { courseBadgeClass, NURSING_COURSES, useStudentProfile } from "@/lib/plans";
import UpgradeModal from "@/components/UpgradeModal";

const WEEK_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const CLINICAL_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function daysUntil(dateStr: string) {
  const target = new Date(dateStr + "T00:00:00").getTime();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((target - today.getTime()) / 86_400_000);
}

function getCurrentWeekDates() {
  const now = new Date();
  const day = now.getDay(); // 0=Sun..6=Sat
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(now.getDate() + mondayOffset);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d.toISOString().slice(0, 10);
  });
}

export default function TodayPage() {
  const router = useRouter();
  const { profile, isPro, update } = useStudentProfile();
  const exams = useLiveQuery(() => db.exams.orderBy("examDate").toArray(), []);
  const lectures = useLiveQuery(async () => (await db.lectures.orderBy("createdAt").reverse().toArray()).filter((l) => l.status === "ready"), []);
  const dueCards = useLiveQuery(() => db.cards.where("due").below(Date.now()).count(), []) ?? 0;
  const openQuiz = useLiveQuery(
    async () => (await db.attempts.toArray()).filter((a) => !a.finishedAt).sort((a, b) => b.startedAt - a.startedAt)[0] ?? null,
    [],
  );

  const [coachStep, setCoachStep] = useState<1 | 2 | 0>(1);
  const [showAddExam, setShowAddExam] = useState(false);
  const [showSyllabus, setShowSyllabus] = useState(false);
  const [showClinical, setShowClinical] = useState(false);
  const [syllabusText, setSyllabusText] = useState("");
  const [title, setTitle] = useState("");
  const [course, setCourse] = useState<string>("Med-Surg");
  const [examDate, setExamDate] = useState(() => new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10));
  const [targetScore, setTargetScore] = useState(85);
  const [notes, setNotes] = useState("");
  const [lectureIds, setLectureIds] = useState<string[]>([]);
  const [busyId, setBusyId] = useState("");
  const [seeding, setSeeding] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayLabel = new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
  const weekDates = getCurrentWeekDates();
  const studiedThisWeek = weekDates.filter((d) => profile.studyDates.includes(d)).length;

  const upcomingExams = (exams || []).filter((e) => daysUntil(e.examDate) >= 0);
  const nextExam = upcomingExams[0];

  const addExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !examDate) return;
    await db.exams.add({
      id: uid(),
      title: title.trim(),
      course,
      examDate,
      lectureIds,
      targetScore,
      notes: notes.trim() || undefined,
      createdAt: Date.now(),
    });
    setTitle("");
    setNotes("");
    setLectureIds([]);
    setShowAddExam(false);
    setCoachStep(0);
  };

  const importSyllabus = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = syllabusText
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    const baseDays = [6, 20, 34];
    const items = lines.length
      ? lines.slice(0, 4).map((line, i) => ({
          title: line.slice(0, 70),
          days: baseDays[i] || 14 + i * 10,
        }))
      : [
          { title: "Exam 1 — Foundations & Fluid Balance", days: 6 },
          { title: "Exam 2 — Cardiac & Respiratory Pharm", days: 20 },
        ];
    for (const item of items) {
      await db.exams.add({
        id: uid(),
        title: item.title,
        course,
        examDate: new Date(Date.now() + item.days * 86_400_000).toISOString().slice(0, 10),
        lectureIds: lectures?.length ? [lectures[0].id] : [],
        targetScore: 85,
        createdAt: Date.now(),
      });
    }
    setSyllabusText("");
    setShowSyllabus(false);
    setCoachStep(0);
  };

  const toggleClinicalDay = (day: string) => {
    const next = profile.clinicalDays.includes(day)
      ? profile.clinicalDays.filter((d) => d !== day)
      : [...profile.clinicalDays, day];
    update({ clinicalDays: next });
  };

  const launchReview = async (examId: string, ids: string[], examTitle: string) => {
    if (!isPro) {
      setUpgradeOpen(true);
      return;
    }
    if (!ids.length) return;
    setBusyId(examId);
    try {
      const attemptId = await startExamReview(ids, Math.min(50, Math.max(10, ids.length * 10)), `${examTitle} Review`);
      router.push(`/quiz/${attemptId}`);
    } catch (e) {
      alert((e as Error).message);
      setBusyId("");
    }
  };

  const trySample = async () => {
    setSeeding(true);
    const id = await seedSampleLecture();
    router.push(`/lecture/${id}`);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header Row: Today + Weekly Study Dots */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-extrabold text-ink sm:text-4xl">Today</h1>
          <p className="mt-0.5 text-sm text-ink-soft">{todayLabel}</p>
        </div>

        <div className="text-right">
          <div className="flex items-center justify-end gap-1.5">
            {weekDates.map((d, i) => {
              const isToday = d === todayStr;
              const studied = profile.studyDates.includes(d);
              return (
                <div key={d} className="flex flex-col items-center gap-1">
                  <span className="text-[10px] font-bold text-ink-mute">{WEEK_LETTERS[i]}</span>
                  <span
                    className={`grid h-6 w-6 place-items-center rounded-full border text-[10px] font-bold transition ${
                      studied
                        ? "border-ink bg-ink text-white"
                        : isToday
                          ? "border-2 border-brand-600 bg-white text-brand-700"
                          : "border-brand-200/70 bg-white/70 text-transparent"
                    }`}
                  >
                    {studied ? "✓" : "·"}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-1.5 text-[11px] text-ink-mute">
            {studiedThisWeek === 0
              ? "No study days yet this week"
              : `${studiedThisWeek} study day${studiedThisWeek === 1 ? "" : "s"} this week 💗`}
          </p>
        </div>
      </div>

      {/* Main Column + Floating Coachmark */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,36rem)_17rem]">
        <div className="space-y-5">
          {/* Top Action Card */}
          {!lectures?.length ? (
            <section className="card-cute rounded-3xl p-6">
              <h2 className="text-base font-extrabold text-ink">Start with a lecture</h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                Upload your slides or notes. Quiz yourself on them, read the nursing study guide, or learn them topic by topic.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Link href="/upload" className="btn-pink rounded-full px-5 py-2.5 text-sm font-bold">
                  Upload a lecture
                </Link>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={trySample}
                  className="text-xs font-bold text-brand-700 hover:underline"
                >
                  {seeding ? "Loading sample…" : "No file handy? Try a sample →"}
                </button>
              </div>
            </section>
          ) : (
            <section className="card-cute rounded-3xl p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-ink">Pick up where you left off</h2>
                <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-700">
                  {dueCards} card{dueCards === 1 ? "" : "s"} due
                </span>
              </div>
              <p className="mt-1 text-sm text-ink-soft">
                Latest lecture: <strong className="text-brand-900">{lectures[0].title}</strong>
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {openQuiz && (
                  <Link href={`/quiz/${openQuiz.id}`} className="btn-pink rounded-full px-5 py-2 text-xs font-bold">
                    📝 Continue quiz
                    {openQuiz.build ? " (writing…)" : ` (${Object.keys(openQuiz.answers).length}/${openQuiz.questionIds.length})`}
                  </Link>
                )}
                <Link href={`/lecture/${lectures[0].id}`} className={`${openQuiz ? "btn-soft" : "btn-pink"} rounded-full px-5 py-2 text-xs font-bold`}>
                  Open study guide &amp; quiz
                </Link>
                <Link
                  href="/cards"
                  className="rounded-full btn-soft px-4 py-2 text-xs font-bold text-ink"
                >
                  Review {dueCards} flashcards
                </Link>
                <Link
                  href="/upload"
                  className="rounded-full btn-soft px-4 py-2 text-xs font-bold text-ink"
                >
                  + Upload another
                </Link>
              </div>
            </section>
          )}

          {/* Next Exam Dashed Card (exact signature look) */}
          <section className="rounded-3xl border-2 border-brand-600/75 bg-white/95 p-1.5 shadow-sm">
            <div className="rounded-[20px] border border-dashed border-brand-300/90 p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-bold text-brand-900">Next exam</div>
                  {nextExam ? (
                    <>
                      <h3 className="font-display mt-1 text-2xl font-extrabold text-ink">{nextExam.title}</h3>
                      <p className="mt-0.5 text-xs text-ink-soft">
                        {new Date(nextExam.examDate + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} · {nextExam.course} · Goal {nextExam.targetScore}%
                      </p>
                    </>
                  ) : (
                    <>
                      <h3 className="font-display mt-1 text-2xl italic text-ink-mute">Your next exam</h3>
                      <p className="mt-0.5 text-xs text-ink-mute">Its date and the lectures it covers</p>
                    </>
                  )}
                </div>

                <div className="text-right">
                  <div className="font-display text-4xl font-bold text-brand-700">
                    {nextExam ? Math.max(0, daysUntil(nextExam.examDate)) : "?"}
                  </div>
                  <div className="text-[11px] font-medium text-ink-mute">days left</div>
                </div>
              </div>

              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-brand-100">
                <div
                  className="h-full rounded-full bg-brand-500 transition-all"
                  style={{ width: nextExam ? "35%" : "0%" }}
                />
              </div>
              <p className="mt-2 text-xs text-ink-mute">
                {nextExam
                  ? `${nextExam.lectureIds.length} lecture${nextExam.lectureIds.length === 1 ? "" : "s"} linked · keep quizzing to turn topics solid`
                  : "How many of its topics you have solid"}
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {nextExam && nextExam.lectureIds.length > 0 && (
                  <button
                    disabled={busyId === nextExam.id}
                    onClick={() => launchReview(nextExam.id, nextExam.lectureIds, nextExam.title)}
                    className="btn-pink rounded-full px-4 py-2 text-xs font-bold"
                  >
                    {busyId === nextExam.id ? "Building…" : isPro ? "Start Exam Review ✨" : "🔒 Exam Review (Pro)"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowSyllabus((s) => !s);
                    setShowAddExam(false);
                  }}
                  className="rounded-full btn-soft px-4 py-2 text-xs font-bold text-ink"
                >
                  Add a syllabus
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddExam((s) => !s);
                    setShowSyllabus(false);
                  }}
                  className="rounded-full btn-soft px-4 py-2 text-xs font-bold text-ink"
                >
                  Add an exam date
                </button>
              </div>

              <p className="mt-3 text-[11px] text-ink-mute">
                Reads the dates from your syllabus. Doesn&apos;t use your free upload.
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-brand-100 pt-3 text-xs text-ink-soft">
                <span>Clinical days on a separate schedule?</span>
                <button
                  type="button"
                  onClick={() => setShowClinical((c) => !c)}
                  className="font-bold text-brand-700 hover:underline"
                >
                  {profile.clinicalDays.length
                    ? `Clinicals: ${profile.clinicalDays.join(", ")} (Edit)`
                    : "Add my clinical schedule →"}
                </button>
              </div>
            </div>
          </section>

          {/* Clinical Days Picker */}
          {showClinical && (
            <div className="card-cute rounded-3xl p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-ink">🩺 Which days do you have clinicals?</h3>
                <button onClick={() => setShowClinical(false)} className="text-xs font-bold text-brand-600">Done</button>
              </div>
              <p className="mt-1 text-xs text-ink-soft">Nursely keeps clinical shift days lighter so you never burn out before an exam.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {CLINICAL_DAYS.map((day) => {
                  const active = profile.clinicalDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleClinicalDay(day)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                        active ? "border-ink bg-ink text-white" : "border-brand-200 bg-white text-brand-900 hover:bg-brand-50"
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Add Syllabus Panel */}
          {showSyllabus && (
            <form onSubmit={importSyllabus} className="card-cute space-y-3 rounded-3xl p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-ink">📄 Add your course syllabus</h3>
                <button type="button" onClick={() => setShowSyllabus(false)} className="text-xs text-ink-mute">Close</button>
              </div>
              <p className="text-xs text-ink-soft">
                Paste your exam schedule lines (or leave blank to load sample Med-Surg exam dates). Doesn&apos;t count against your free upload!
              </p>
              <select
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                className="w-full rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm"
              >
                {NURSING_COURSES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <textarea
                value={syllabusText}
                onChange={(e) => setSyllabusText(e.target.value)}
                placeholder={"Exam 1 — Fluid & Electrolytes (Oct 14)\nExam 2 — Cardiac & Diuretics (Oct 28)"}
                className="h-24 w-full rounded-2xl border border-brand-200 bg-white p-3 text-sm"
              />
              <button type="submit" className="btn-pink rounded-full px-5 py-2 text-xs font-bold">
                Extract exam dates ✨
              </button>
            </form>
          )}

          {/* Add Exam Date Form */}
          {showAddExam && (
            <form onSubmit={addExam} className="card-cute space-y-4 rounded-3xl p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-ink">🗓️ Add an exam date</h3>
                <button type="button" onClick={() => setShowAddExam(false)} className="text-xs text-ink-mute">Close</button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-ink-soft">
                  Exam name
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Med-Surg II Exam 2"
                    className="mt-1 w-full rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm font-normal"
                  />
                </label>
                <label className="block text-xs font-semibold text-ink-soft">
                  Course
                  <select value={course} onChange={(e) => setCourse(e.target.value)} className="mt-1 w-full rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm font-normal">
                    {NURSING_COURSES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="block text-xs font-semibold text-ink-soft">
                  Exam date
                  <input type="date" required value={examDate} onChange={(e) => setExamDate(e.target.value)} className="mt-1 w-full rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm font-normal" />
                </label>
                <label className="block text-xs font-semibold text-ink-soft">
                  Goal score ({targetScore}%)
                  <input type="range" min={75} max={100} value={targetScore} onChange={(e) => setTargetScore(Number(e.target.value))} className="mt-3 w-full accent-[#3b2240]" />
                </label>
              </div>
              {!!lectures?.length && (
                <div>
                  <div className="mb-1.5 text-xs font-semibold text-ink-soft">Lectures on this exam</div>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {lectures.map((l) => (
                      <label key={l.id} className="flex cursor-pointer items-center gap-2 rounded-xl border border-brand-100 bg-white px-3 py-2 text-xs">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[#3b2240]"
                          checked={lectureIds.includes(l.id)}
                          onChange={() =>
                            setLectureIds(lectureIds.includes(l.id) ? lectureIds.filter((x) => x !== l.id) : [...lectureIds, l.id])
                          }
                        />
                        <span className="truncate">{l.title}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Professor notes (optional)"
                className="w-full rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm"
              />
              <button type="submit" className="btn-pink rounded-full px-5 py-2 text-xs font-bold">
                Save exam date
              </button>
            </form>
          )}

          {/* Additional Upcoming Exams */}
          {upcomingExams.length > 1 && (
            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-ink-mute">Coming up later</div>
              {upcomingExams.slice(1).map((ex) => (
                <div key={ex.id} className="card-cute flex items-center justify-between gap-3 rounded-2xl p-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${courseBadgeClass(ex.course)}`}>{ex.course}</span>
                      <span className="text-xs font-bold text-brand-700">{daysUntil(ex.examDate)} days left</span>
                    </div>
                    <div className="mt-1 truncate font-extrabold text-ink">{ex.title}</div>
                  </div>
                  <button onClick={() => db.exams.delete(ex.id)} className="text-xs text-ink-mute hover:text-rose-600">
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Dismissible Onboarding Coachmark ("1 OF 2 · Add your syllabus") */}
        {coachStep > 0 && (
          <aside className="card-cute relative hidden rounded-3xl p-5 lg:block">
            <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-ink-mute">
              <span>{coachStep} of 2</span>
              <button onClick={() => setCoachStep(0)} className="text-xs hover:text-brand-900" aria-label="Dismiss tip">✕</button>
            </div>
            {coachStep === 1 ? (
              <>
                <h3 className="mt-2 font-extrabold text-ink">Add your syllabus</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                  Your exams and due dates land here, and each exam gets a countdown and what to study for it.
                </p>
                <div className="mt-4 text-right">
                  <button
                    onClick={() => setCoachStep(2)}
                    className="rounded-full btn-soft px-4 py-1.5 text-xs font-bold text-ink"
                  >
                    Next
                  </button>
                </div>
              </>
            ) : (
              <>
                <h3 className="mt-2 font-extrabold text-ink">Mark clinical days</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                  Tell Nursely which days you&apos;re on the floor so your daily review plan fits around 12-hour shifts.
                </p>
                <div className="mt-4 text-right">
                  <button
                    onClick={() => setCoachStep(0)}
                    className="btn-pink rounded-full px-4 py-1.5 text-xs font-bold"
                  >
                    Got it 💗
                  </button>
                </div>
              </>
            )}
          </aside>
        )}
      </div>

      {upgradeOpen && <UpgradeModal feature="exam_review" onClose={() => setUpgradeOpen(false)} />}
    </div>
  );
}
