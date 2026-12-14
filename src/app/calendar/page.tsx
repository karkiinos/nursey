"use client";
import { localDay } from "@/lib/dates";
import { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, Check, Plus, X } from "lucide-react";
import { StudyBuddy, StudyToy, type ToyName } from "@/components/StudyArt";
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
  return (Date.parse(dateStr) - Date.parse(localDay())) / 86_400_000;
}

function getCurrentWeekDates() {
  const now = new Date();
  const mondayOffset = 1 - (now.getDay() || 7);
  return Array.from({ length: 7 }, (_, i) => localDay(mondayOffset + i, now));
}

export default function TodayPage() {
  const router = useRouter();
  const { profile, isPro, update, hydrated } = useStudentProfile();
  const exams = useLiveQuery(() => db.exams.orderBy("examDate").toArray(), []);
  const lectures = useLiveQuery(async () => (await db.lectures.orderBy("createdAt").reverse().toArray()).filter((l) => l.status === "ready"), []);
  const dueCards = useLiveQuery(() => db.cards.where("due").below(Date.now()).count(), []) ?? 0;
  const openQuiz = useLiveQuery(
    async () => (await db.attempts.toArray()).filter((a) => !a.finishedAt).sort((a, b) => b.startedAt - a.startedAt)[0] ?? null,
    [],
  );

  const [coachStep, setCoachStepState] = useState<1 | 2 | 0>(0);
  // Show the 2-step tip once, not on every visit.
  useEffect(() => {
    if (localStorage.getItem("nursely_today_tips_done") !== "1") setCoachStepState(1);
  }, []);
  const setCoachStep = (step: 1 | 2 | 0) => {
    setCoachStepState(step);
    if (step === 0) localStorage.setItem("nursely_today_tips_done", "1");
  };
  const [showAddExam, setShowAddExam] = useState(false);
  const [showSyllabus, setShowSyllabus] = useState(false);
  const [showClinical, setShowClinical] = useState(false);
  const [syllabusText, setSyllabusText] = useState("");
  const [title, setTitle] = useState("");
  const [course, setCourse] = useState<string>("Med-Surg");
  const [examDate, setExamDate] = useState(() => localDay(7));
  const [targetScore, setTargetScore] = useState(85);
  const [notes, setNotes] = useState("");
  const [lectureIds, setLectureIds] = useState<string[]>([]);
  const [busyId, setBusyId] = useState("");
  const [seeding, setSeeding] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  if (!hydrated || !lectures || !exams) return null;

  const todayStr = localDay();
  const todayLabel = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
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
        examDate: localDay(item.days),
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
    <div className="today">
      <header className="welcome">
        <div>
          <h1>Hi, {profile.name && profile.name !== "Future RN" ? profile.name.trim().split(" ")[0] : "Future RN"}!</h1>
          <p><CalendarDays size={18} />{todayLabel}</p>
        </div>
        <StudyBuddy />
      </header>

      <div className="daily-plan">
        <div className="min-w-0 space-y-6">
          {/* Pick up where you left off: one row per thing, one action each */}
          {!lectures?.length ? (
            <section className="card-cute start-lecture">
              <StudyToy name="upload" size={89} />
              <h2>Start with a lecture</h2>
              <p>Upload slides or notes to get a study guide, NCLEX-style quizzes and flashcards.</p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link href="/upload" className="btn-pink inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm">
                  Upload a lecture <ArrowRight size={17} />
                </Link>
                <button type="button" disabled={seeding} onClick={trySample} className="btn-soft rounded-full px-5 py-3 text-sm">
                  {seeding ? "Loading sample…" : "Try a sample"}
                </button>
              </div>
            </section>
          ) : (
            <section className="card-cute">
              <h2>Pick up where you left off</h2>
              <ul className="mt-2 divide-y divide-line">
                {openQuiz && (
                  <TodayRow
                    icon="quiz"
                    title={openQuiz.title}
                    sub={openQuiz.build ? "Quiz · still being written" : `Quiz · ${Object.keys(openQuiz.answers).length} of ${openQuiz.questionIds.length} answered`}
                    href={`/quiz/${openQuiz.id}`}
                    action="Resume"
                  />
                )}
                <TodayRow
                  icon="notes"
                  title={lectures[0].title}
                  sub="Latest lecture · study guide, quizzes & flashcards"
                  href={`/lecture/${lectures[0].id}`}
                  action="Open"
                />
                {dueCards > 0 && (
                  <TodayRow
                    icon="cards"
                    title={`${dueCards} flashcard${dueCards === 1 ? "" : "s"} due`}
                    sub="A few minutes of spaced review"
                    href="/cards"
                    action="Review"
                  />
                )}
              </ul>
            </section>
          )}

          {/* Next exam */}
          <section className="card-cute rounded-3xl p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="flex items-center gap-3"><StudyToy name="target" size={43} />Next exam</h2>
                {nextExam ? (
                  <>
                    <h3 className="font-display mt-3 text-xl font-bold text-ink">{nextExam.title}</h3>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      {new Date(nextExam.examDate + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} · {nextExam.course} ·{" "}
                      {nextExam.lectureIds.length} lecture{nextExam.lectureIds.length === 1 ? "" : "s"} linked
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-3 text-sm text-ink-soft">Add an exam date to see your countdown and plan your review.</p>
                  </>
                )}
              </div>
              {nextExam && (
                <div className="shrink-0 rounded-2xl bg-brand-50 px-4 py-2 text-center">
                  <div className="font-display text-3xl font-bold leading-none text-brand-700">{Math.max(0, daysUntil(nextExam.examDate))}</div>
                  <div className="mt-1 text-[11px] font-semibold text-ink-mute">days left</div>
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
              {nextExam && nextExam.lectureIds.length > 0 ? (
                <button
                  disabled={busyId === nextExam.id}
                  onClick={() => launchReview(nextExam.id, nextExam.lectureIds, nextExam.title)}
                  className="btn-pink rounded-full px-5 py-2 text-xs font-bold"
                >
                  {busyId === nextExam.id ? "Building…" : isPro ? "Start exam review" : "🔒 Exam review (Pro)"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setShowAddExam((v) => !v);
                    setShowSyllabus(false);
                  }}
                  className="btn-soft inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm"
                >
                  <Plus size={16} /> Add exam
                </button>
              )}
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-brand-700">
                {nextExam && nextExam.lectureIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddExam((v) => !v);
                      setShowSyllabus(false);
                    }}
                    className="hover:underline"
                  >
                    Add exam
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowSyllabus((v) => !v);
                    setShowAddExam(false);
                  }}
                  className="hover:underline"
                >
                  Paste syllabus
                </button>
                <button type="button" onClick={() => setShowClinical((c) => !c)} className="hover:underline">
                  {profile.clinicalDays.length ? `Clinicals: ${profile.clinicalDays.join(", ")}` : "Clinical days"}
                </button>
                {nextExam && (
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`Remove "${nextExam.title}" from your exams?`)) void db.exams.delete(nextExam.id);
                    }}
                    className="text-ink-mute hover:text-rose-600"
                  >
                    Remove
                  </button>
                )}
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
                  <input type="range" min={75} max={100} value={targetScore} onChange={(e) => setTargetScore(Number(e.target.value))} className="mt-3 w-full accent-brand-600" />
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
                          className="h-4 w-4 accent-brand-600"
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

        <div className="daily-side space-y-6">
          <section className="card-cute">
            <h2 className="flex items-center gap-2.5"><StudyToy name="calendar" size={40} />This week</h2>
            <div className="week-days">
              {weekDates.map((d, i) => {
                const studied = profile.studyDates.includes(d);
                return (
                  <div key={d} aria-current={d === todayStr ? "date" : undefined} title={d}>
                    {WEEK_LETTERS[i]}
                    <span className={studied ? "studied" : ""}>
                      {studied ? <Check size={16} aria-label="Studied" /> : Number(d.slice(-2))}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="text-sm text-ink-soft">
              {studiedThisWeek === 0 ? "Study today to start your streak." :
                `${studiedThisWeek} study day${studiedThisWeek === 1 ? "" : "s"} this week`}
            </p>
          </section>

          {coachStep > 0 && (
            <aside className="card-cute study-tip">
              <button className="float-right p-1 text-ink-soft" onClick={() => setCoachStep(0)} aria-label="Dismiss tip"><X size={17} /></button>
              <StudyToy name={coachStep === 1 ? "notes" : "quiz"} size={51} />
              <h3 className="mt-3 text-xl">{coachStep === 1 ? "Add your syllabus" : "Mark clinical days"}</h3>
              <p className="mt-2 text-sm text-ink-soft">
                {coachStep === 1
                  ? "Keep exam dates together and see how much time you have to study."
                  : "Choose your clinical days to plan around longer shifts."}
              </p>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-xs text-ink-mute">{coachStep} of 2</span>
                <button onClick={() => setCoachStep(coachStep === 1 ? 2 : 0)} className="btn-soft inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs">
                  {coachStep === 1 ? <>Next <ArrowRight size={14} /></> : "Got it"}
                </button>
              </div>
            </aside>
          )}
        </div>
      </div>

      {upgradeOpen && <UpgradeModal feature="exam_review" onClose={() => setUpgradeOpen(false)} />}
    </div>
  );
}

function TodayRow({ icon, title, sub, href, action }: { icon: ToyName; title: string; sub: string; href: string; action: string }) {
  return (
    <li>
      <Link href={href} className="group flex items-center gap-3 py-3">
        <StudyToy name={icon} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-ink">{title}</span>
          <span className="block truncate text-xs text-ink-mute">{sub}</span>
        </span>
        <span className="shrink-0 text-sm font-bold text-brand-700 group-hover:underline">{action} →</span>
      </Link>
    </li>
  );
}
