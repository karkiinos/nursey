"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { seedSampleLecture } from "@/lib/db";
import { PRICING } from "@/lib/plans";
import HeroDemoCard from "@/components/HeroDemoCard";

const FAQ_ITEMS = [
  {
    q: "What file types can I upload?",
    a: "PDFs, PowerPoint decks (.pptx), Word docs (.docx), plain text/notes, plus photos or screenshots straight from your phone camera (handouts, whiteboards, med charts). Combine multiple files into a single lecture.",
  },
  {
    q: "Can Nursey read diagrams, tables, and handwritten notes inside slides?",
    a: "Yes! Nursey processes slides, embedded figures, and uploaded photos visually so lab tables, clinical flowcharts, and whiteboard drawings are captured in your study guide and quiz questions.",
  },
  {
    q: "Are the questions really like my nursing school exams?",
    a: "Yes. Every item is written at the application and analysis level using the NCSBN Clinical Judgment Model (recognize cues -> analyze -> prioritize -> act -> evaluate), ABCs, Maslow, and Five Rights of Delegation — with both multiple choice and SATA.",
  },
  {
    q: "How do you prevent AI hallucinations or outside drug values?",
    a: "Nursey treats your uploaded lecture as the sole source of truth. Every single answer choice rationale cites the exact Slide, Page, or Photo it came from, and one click opens that source slide right beside the question.",
  },
  {
    q: "Will I see the same questions over and over?",
    a: "No! Unseen questions always come first, followed by ones you missed. Pro lets you generate up to 100 fresh non-repeating questions per lecture, and any question you flag is permanently removed.",
  },
  {
    q: "Why use Nursey instead of NotebookLM or ChatGPT?",
    a: "NotebookLM and ChatGPT give generic study trivia and often pull outside internet facts your professor never taught. Nursey is engineered specifically for nursing school: clinical scenarios, hold parameters, SATA practice, med/lab tables, and slide-cited rationales for every single option.",
  },
  {
    q: "What's included in the free plan?",
    a: `Your first full lecture is 100% free — no credit card required. It includes the full nursing study guide, up to 20 NCLEX-style MC & SATA questions with every choice explained, 25 flashcards, 2 Learn Mode topics, 5 Ask-My-Notes tutor chats, and up to 3 shared classmate quizzes. Pro is $${PRICING.pro.priceMonthly}/month or $${PRICING.pro.priceYearlyTotal}/year ($${PRICING.pro.priceYearlyMonthly}/mo).`,
  },
];

export default function FrontPage() {
  const router = useRouter();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [seeding, setSeeding] = useState(false);

  const trySample = async () => {
    setSeeding(true);
    const id = await seedSampleLecture();
    router.push(`/lecture/${id}`);
  };

  return (
    <div>
      {/* 1. HERO SECTION (2-column split with interactive SATA demo) */}
      <section className="mx-auto max-w-6xl px-4 pt-10 pb-14 sm:pt-14 sm:pb-20">
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand-600">
              Built for nursing students
            </div>
            <h1 className="font-display mt-3 text-4xl font-bold leading-[1.08] text-brand-950 sm:text-5xl lg:text-[3.35rem]">
              The{" "}
              <span className="relative inline-block italic text-brand-600">
                cuter, smarter way
                <svg
                  viewBox="0 0 220 12"
                  className="absolute -bottom-1.5 left-0 w-full text-brand-300"
                  fill="none"
                  aria-hidden
                >
                  <path d="M2 8.5C58 2.5 162 2 218 8" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
                </svg>
              </span>{" "}
              through{" "}
              <span className="italic text-brand-700">nursing school.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#5c394b] sm:text-lg">
              Upload your professor&apos;s lecture slides, handouts, or whiteboard photos. Get{" "}
              <strong className="text-brand-900">NCLEX-style MC &amp; SATA questions</strong> grounded strictly in your notes — with a slide-cited rationale for every single choice.
            </p>

            {/* 2-col highlight card */}
            <div className="card-cute mt-6 grid grid-cols-2 divide-x divide-brand-100 rounded-2xl p-4">
              <div className="pr-4">
                <div className="font-display text-2xl font-bold text-brand-700">MC + SATA</div>
                <div className="text-xs text-[#7a5467]">Clinical judgment, ABCs &amp; delegation</div>
              </div>
              <div className="pl-4">
                <div className="font-display text-2xl font-bold text-brand-700">100% yours</div>
                <div className="text-xs text-[#7a5467]">Cited straight to your Slide N or Photo N</div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href="/signup" className="btn-pink rounded-full px-7 py-3.5 text-sm font-bold sm:text-base">
                Start free
              </Link>
              <button
                type="button"
                disabled={seeding}
                onClick={trySample}
                className="rounded-full border border-brand-300 bg-white px-5 py-3.5 text-sm font-bold text-brand-700 transition hover:bg-brand-50"
              >
                {seeding ? "Opening sample…" : "🩺 Try live sample lecture"}
              </button>
            </div>
            <p className="mt-2.5 text-xs text-[#8a6578]">
              Your first lecture is free — quiz and study guide included. No card needed.
            </p>

            <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-[#5c394b]">
              <li><span className="text-brand-500">✓</span> Rationales for every option</li>
              <li><span className="text-brand-500">✓</span> Med tables, labs &amp; red flags</li>
              <li><span className="text-brand-500">✓</span> Zero generic NotebookLM fluff</li>
            </ul>
          </div>

          <HeroDemoCard />
        </div>
      </section>

      {/* 2. FRAMING BAND */}
      <section className="border-y border-brand-200/60 bg-white/75 py-6 text-center">
        <p className="font-display mx-auto max-w-3xl px-4 text-lg font-medium text-brand-900 sm:text-xl">
          NCLEX-style practice questions made strictly from nursing students&apos; own lectures.
        </p>
      </section>

      {/* 3. HOW IT WORKS (2x2 numbered grid) */}
      <section id="how" className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <div className="max-w-xl">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand-600">How it works</div>
          <h2 className="font-display mt-2 text-3xl font-bold text-brand-950 sm:text-4xl">
            Lecture in.{" "}
            <span className="italic text-brand-600 underline decoration-brand-300 decoration-wavy underline-offset-4">
              Exam out.
            </span>
          </h2>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {/* Card 1 */}
          <div className="card-cute relative overflow-hidden rounded-3xl p-6">
            <span className="font-display pointer-events-none absolute top-2 right-5 text-7xl font-bold text-brand-100">1</span>
            <h3 className="font-display relative text-xl font-bold text-brand-900">Upload your lecture</h3>
            <p className="relative mt-1.5 text-sm leading-relaxed text-[#6b4658]">
              Drop your professor&apos;s slide deck, Word notes, or snap photos of clinical handouts &amp; whiteboards right from your phone.
            </p>
            <div className="relative mt-4 flex flex-wrap gap-1.5 text-xs font-semibold">
              {[".pdf", ".pptx", ".docx", ".txt", "📷 photos", "reads diagrams"].map((tag) => (
                <span key={tag} className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 text-brand-700">
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Card 2 */}
          <div className="card-cute relative overflow-hidden rounded-3xl p-6">
            <span className="font-display pointer-events-none absolute top-2 right-5 text-7xl font-bold text-brand-100">2</span>
            <h3 className="font-display relative text-xl font-bold text-brand-900">Shape your quiz</h3>
            <p className="relative mt-1.5 text-sm leading-relaxed text-[#6b4658]">
              Choose your question count, dial in exactly how many SATA questions you want, filter by topic, or type a custom focus.
            </p>
            <div className="relative mt-4 flex flex-wrap items-center gap-1.5 text-xs font-bold">
              {["10", "15", "20", "25"].map((n) => (
                <span
                  key={n}
                  className={`rounded-xl border px-3 py-1 ${
                    n === "15" ? "border-brand-600 bg-brand-600 text-white" : "border-brand-200 bg-white text-brand-900"
                  }`}
                >
                  {n}
                </span>
              ))}
              <span className="rounded-full bg-lavender-100 px-2.5 py-1 text-lavender-700">SATA ×5</span>
              <span className="rounded-full bg-rose-100 px-2.5 py-1 text-rose-700">Pharm</span>
            </div>
          </div>

          {/* Card 3 */}
          <div className="card-cute relative overflow-hidden rounded-3xl p-6">
            <span className="font-display pointer-events-none absolute top-2 right-5 text-7xl font-bold text-brand-100">3</span>
            <h3 className="font-display relative text-xl font-bold text-brand-900">The nursing study guide comes with it</h3>
            <p className="relative mt-1.5 text-sm leading-relaxed text-[#6b4658]">
              Automatically structured the way nursing exams test — Medication tables, Critical Lab values, Priorities &amp; Safety red flags, and NCLEX traps.
            </p>
            <div className="relative mt-4 flex flex-wrap gap-1.5 text-xs font-semibold">
              {["Overview", "💊 Medications", "🧪 Labs & Values", "🚩 Red Flags", "NCLEX Focus"].map((t) => (
                <span key={t} className="rounded-full bg-brand-50 px-2.5 py-1 text-brand-800">
                  {t}
                </span>
              ))}
            </div>
          </div>

          {/* Card 4 */}
          <div className="card-cute relative overflow-hidden rounded-3xl p-6">
            <span className="font-display pointer-events-none absolute top-2 right-5 text-7xl font-bold text-brand-100">4</span>
            <h3 className="font-display relative text-xl font-bold text-brand-900">Miss it, then master it</h3>
            <p className="relative mt-1.5 text-sm leading-relaxed text-[#6b4658]">
              Replay only the questions you missed, drill weak topics on your Topic Map, and reinforce meds &amp; labs with spaced-repetition flashcards.
            </p>
            <div className="relative mt-4 space-y-1.5 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-brand-200 bg-brand-50/70 px-3 py-2 font-semibold text-brand-900">
                <span>💗 Review 4 missed questions</span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-brand-700">ROUND 2</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-brand-100 bg-white px-3 py-2 text-[#5c394b]">
                <span>Quiz 3 · Prioritization &amp; Delegation</span>
                <span className="font-bold text-emerald-700">88%</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. CORE PILLARS (Full-width Deep Berry Contrast Band) */}
      <section className="bg-gradient-to-br from-[#6b1038] via-[#831843] to-[#5a0d30] py-16 text-white sm:py-20">
        <div className="mx-auto max-w-6xl px-4">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand-200">
            No hand-waving
          </div>
          <h2 className="font-display mt-2 text-3xl font-bold sm:text-4xl">
            Every answer comes with <span className="italic text-brand-200">receipts.</span>
          </h2>

          {/* Split-view rationale + slide receipt preview */}
          <div className="mt-8 grid gap-4 rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-xs md:grid-cols-2">
            <div className="rounded-2xl bg-white p-5 text-brand-950">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-emerald-700">✓ Option A — Hold furosemide (K⁺ 2.9 mEq/L)</span>
                <span className="rounded-full bg-brand-100 px-2 py-0.5 text-brand-700">See Slide 4</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#5c394b]">
                <strong>Correct.</strong> Furosemide is a potassium-wasting loop diuretic; giving it when K⁺ is already critically low (&lt; 3.5 mEq/L) risks lethal ventricular dysrhythmias and digoxin toxicity.
              </p>
              <div className="mt-3 flex gap-2 text-xs font-bold">
                <span className="rounded-full bg-brand-50 px-3 py-1 text-brand-700">Ask about this</span>
                <span className="rounded-full bg-lavender-100 px-3 py-1 text-lavender-700">Recognize Cues</span>
              </div>
            </div>

            <div className="rounded-2xl border border-white/20 bg-white/10 p-5 text-sm">
              <div className="text-xs font-bold uppercase tracking-wider text-brand-200">📌 Slide 4 · Your Lecture Deck</div>
              <ul className="mt-2.5 space-y-1.5 text-brand-50">
                <li>• Check baseline &amp; daily <strong>K⁺, Mg²⁺, BUN, Creatinine</strong> and BP</li>
                <li className="rounded-lg bg-brand-400/30 px-2 py-1 font-semibold text-white">
                  • Hold &amp; notify HCP if K⁺ &lt; 3.5 mEq/L, SBP &lt; 90, or UOP &lt; 30 mL/hr
                </li>
                <li>• Push IV slowly (no faster than 20 mg/min) to prevent ototoxicity</li>
              </ul>
            </div>
          </div>

          {/* Pillars grid */}
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <div className="rounded-3xl border border-white/15 bg-white/10 p-6">
              <h3 className="font-display text-lg font-bold">A rationale for every choice</h3>
              <p className="mt-1.5 text-sm text-brand-100/90">
                Not just why the right answer works — why each distractor is expected, wrong order, or out of scope.
              </p>
              <div className="mt-3 space-y-1.5 text-xs">
                <div className="rounded-xl bg-emerald-500/20 px-3 py-1.5 text-emerald-100">✓ A: Follow up — K⁺ 2.9 risks dysrhythmia</div>
                <div className="rounded-xl bg-white/10 px-3 py-1.5 text-brand-100">✕ B: Expected — 2+ edema is why Lasix is ordered</div>
              </div>
            </div>

            <div className="rounded-3xl border border-white/15 bg-white/10 p-6">
              <div className="font-display text-5xl font-bold text-brand-200">0</div>
              <h3 className="font-display mt-2 text-lg font-bold">Outside generic banks</h3>
              <p className="mt-1.5 text-sm text-brand-100/90">
                Built strictly from your professor&apos;s slides, lab cutoffs, and emphasis — never random internet trivia.
              </p>
            </div>

            <div className="rounded-3xl border border-white/15 bg-white/10 p-6">
              <h3 className="font-display text-lg font-bold">Ask your notes anything</h3>
              <p className="mt-1.5 text-sm text-brand-100/90">
                Your grounded clinical tutor connects pathophysiology → cues → nursing action and cites the exact slide.
              </p>
              <div className="mt-3 rounded-xl bg-white/10 px-3 py-2 text-xs text-brand-100">
                &ldquo;Make a comparison table of loop vs. K⁺-sparing diuretics&rdquo;
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. WHY NURSING STUDENTS SWITCH FROM NOTEBOOKLM */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <div className="max-w-2xl">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand-600">
            Why not NotebookLM or ChatGPT?
          </div>
          <h2 className="font-display mt-2 text-3xl font-bold text-brand-950 sm:text-4xl">
            Generic AI tests definitions. Nursing school tests{" "}
            <span className="italic text-brand-600">clinical judgment.</span>
          </h2>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {[
            {
              course: "Pharmacology",
              generic: "“What class of drug is spironolactone?”",
              nursey: "“A client on spironolactone starts using a potassium salt substitute. Which action should the nurse take first?”",
              why: "Tests real safety traps, hold parameters, and drug interactions instead of vocabulary flashcards.",
            },
            {
              course: "Med-Surg",
              generic: "“List three symptoms of pulmonary edema.”",
              nursey: "“Four clients are taking diuretics. Which client (pink frothy sputum & SpO2 88%) should the nurse assess first?”",
              why: "Applies ABCs, Maslow, and acute-over-chronic prioritization just like your professor's exams.",
            },
            {
              course: "Fundamentals",
              generic: "“What does delegation mean in nursing?”",
              nursey: "“Which tasks for stable clients on diuretic therapy can the RN safely delegate to assistive personnel? Select all that apply.”",
              why: "Drills RN vs. LPN vs. AP scope of practice (EAT rule: never delegate Evaluation, Assessment, Teaching).",
            },
            {
              course: "OB / Peds & Patho",
              generic: "“Summarize slide 8 in bullet points.”",
              nursey: "Structured Med Cards, Critical Lab Ranges, Safety Red Flags & NCLEX-Style Focus pulled strictly from your deck.",
              why: "Turns messy 70-slide decks into cute, scannable clinical study sheets you actually want to review.",
            },
          ].map((item) => (
            <div key={item.course} className="card-cute rounded-3xl p-6">
              <span className="rounded-full bg-brand-100 px-3 py-0.5 text-xs font-bold text-brand-700">
                {item.course}
              </span>
              <div className="mt-3 rounded-2xl bg-neutral-100/80 p-3 text-xs text-neutral-500">
                <strong className="text-neutral-600">NotebookLM / Generic AI:</strong> {item.generic}
              </div>
              <div className="mt-2 rounded-2xl border border-brand-200 bg-brand-50/70 p-3 text-xs text-brand-950">
                <strong className="text-brand-700">Nursey 💗:</strong> {item.nursey}
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[#6b4658]">{item.why}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 6. LEARN MODE SPOTLIGHT */}
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="card-cute overflow-hidden rounded-3xl bg-gradient-to-br from-brand-50 via-white to-lavender-50 p-6 sm:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-lavender-100 px-3 py-1 text-xs font-bold text-lavender-700">
                🌸 Learn · New
              </span>
              <h2 className="font-display mt-3 text-3xl font-bold text-brand-950">
                Learn it before you&apos;re quizzed on it.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#5c394b]">
                Not ready for a full 25-question exam yet? Learn Mode breaks your lecture into bite-sized topics: clinical snapshot → quick recall cards → an instant NCLEX judgment check.
              </p>
              <p className="mt-2 text-xs font-semibold text-brand-700">
                Free accounts can start 2 topics per lecture — Pro unlocks every topic across all classes.
              </p>
            </div>

            <div className="rounded-3xl border border-brand-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-brand-700">Topic 1 of 4 · Loop Diuretics</span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-700">Step 1 → 2 → 3</span>
              </div>
              <div className="mt-3 space-y-2 text-xs">
                <div className="rounded-2xl bg-brand-50 p-3 text-brand-950">
                  <strong>Clinical Pearl:</strong> Never push IV furosemide faster than 20 mg/min (ototoxicity risk) and hold if K⁺ &lt; 3.5 mEq/L.
                </div>
                <div className="flex items-center justify-between rounded-2xl border border-brand-100 p-3">
                  <span className="font-semibold text-brand-900">Quick Recall: 3 cards ready</span>
                  <span className="font-bold text-brand-600">Flip →</span>
                </div>
                <div className="flex items-center justify-between rounded-2xl border border-lavender-200 bg-lavender-50/70 p-3">
                  <span className="font-semibold text-lavender-700">NCLEX Check: 2 clinical questions</span>
                  <span className="font-bold text-lavender-700">Mastered 💗</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. BEYOND THE QUIZ (Full semester 4-card grid) */}
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand-600">
          Beyond the quiz
        </div>
        <h2 className="font-display mt-2 text-3xl font-bold text-brand-950 sm:text-4xl">
          Built for the full semester.
        </h2>

        <div className="mt-7 grid gap-4 sm:grid-cols-2">
          <div className="card-cute rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <span className="text-xl">🗓️</span>
              <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-[10px] font-bold text-brand-700">TODAY</span>
            </div>
            <h3 className="font-display mt-3 text-xl font-bold text-brand-900">Today &amp; Exam Calendar</h3>
            <p className="mt-1.5 text-sm text-[#6b4658]">
              Add your syllabus exam dates, link lectures to each test, and wake up to a clear daily study checklist with countdowns.
            </p>
          </div>

          <div className="card-cute rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <span className="text-xl">📚</span>
              <span className="rounded-full bg-lavender-100 px-2.5 py-0.5 text-[10px] font-bold text-lavender-700">PRO</span>
            </div>
            <h3 className="font-display mt-3 text-xl font-bold text-brand-900">Exam Review</h3>
            <p className="mt-1.5 text-sm text-[#6b4658]">
              Combine up to 10 lectures into one cumulative practice exam — putting unseen and missed questions first.
            </p>
          </div>

          <div className="card-cute rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <span className="text-xl">🎯</span>
              <span className="rounded-full bg-lavender-100 px-2.5 py-0.5 text-[10px] font-bold text-lavender-700">PRO</span>
            </div>
            <h3 className="font-display mt-3 text-xl font-bold text-brand-900">Topic Map &amp; Quiz My Gaps</h3>
            <p className="mt-1.5 text-sm text-[#6b4658]">
              See every topic graded Solid, Getting There, or Needs Work — then launch a targeted 10-question drill on your shaky spots.
            </p>
          </div>

          <div className="card-cute rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <span className="text-xl">🎧</span>
              <span className="rounded-full bg-lavender-100 px-2.5 py-0.5 text-[10px] font-bold text-lavender-700">PRO</span>
            </div>
            <h3 className="font-display mt-3 text-xl font-bold text-brand-900">Listen on your commute</h3>
            <p className="mt-1.5 text-sm text-[#6b4658]">
              Tap Listen to have your study guide read aloud with paragraph highlighting on the drive to clinicals.
            </p>
          </div>
        </div>
      </section>

      {/* 8. PEER SHARING */}
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="card-cute rounded-3xl border-brand-200 bg-white p-7 sm:p-10">
          <div className="grid items-center gap-6 md:grid-cols-[1.2fr_0.8fr]">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand-600">
                Study groups, minus the group project energy
              </div>
              <h2 className="font-display mt-2 text-3xl font-bold text-brand-950">
                One link shares the whole quiz.
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#6b4658]">
                Send one Nursey link to your nursing cohort group chat. Classmates can take the exact same professor-specific questions and read every rationale without uploading anything — and everyone&apos;s score stays 100% private.
              </p>
            </div>
            <div className="rounded-2xl border border-brand-200 bg-brand-50/70 p-4 text-xs">
              <div className="font-bold text-brand-900">👯‍♀️ Cohort Study Link</div>
              <div className="mt-2 truncate rounded-xl border border-brand-200 bg-white px-3 py-2 font-mono text-[11px] text-brand-700">
                nursey.app/share#q=cardiac-pharm-exam2
              </div>
              <div className="mt-2.5 flex justify-between text-[11px] text-[#7a5467]">
                <span>✓ 3 free classmate quizzes</span>
                <span>✓ Private scores</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. FAQ ACCORDION */}
      <section id="faq" className="mx-auto max-w-3xl px-4 pb-16">
        <div className="text-center">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand-600">Fair questions</div>
          <h2 className="font-display mt-2 text-3xl font-bold text-brand-950">Before you ask.</h2>
        </div>

        <div className="mt-7 divide-y divide-brand-100 rounded-3xl border border-brand-200/70 bg-white/95 shadow-sm">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left font-bold text-brand-950 hover:text-brand-700"
                >
                  <span className="text-sm sm:text-base">{item.q}</span>
                  <span className="text-lg font-normal text-brand-500">{isOpen ? "−" : "+"}</span>
                </button>
                {isOpen && (
                  <p className="px-6 pb-5 text-sm leading-relaxed text-[#6b4658]">{item.a}</p>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-4 text-center">
          <Link href="/faq" className="text-xs font-bold text-brand-600 hover:underline">
            Read all FAQs →
          </Link>
        </div>
      </section>

      {/* 10. FINAL CTA BANNER */}
      <section className="mx-auto max-w-4xl px-4 pb-6 text-center">
        <div className="card-cute rounded-3xl bg-gradient-to-br from-brand-100/80 via-white to-lavender-100/80 p-8 sm:p-12">
          <h2 className="font-display text-3xl font-bold text-brand-950 sm:text-4xl">
            Tonight&apos;s lecture could be tomorrow&apos;s exam.
          </h2>
          <p className="mx-auto mt-2.5 max-w-lg text-sm text-[#6b4658]">
            Your first lecture is free — NCLEX-style quiz, slide-cited rationales, study guide, and flashcards included. No card needed.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/signup" className="btn-pink rounded-full px-8 py-3.5 text-sm font-bold sm:text-base">
              Start free with one upload
            </Link>
            <Link href="/pricing" className="rounded-full border border-brand-300 bg-white px-6 py-3.5 text-sm font-bold text-brand-700 hover:bg-brand-50">
              See pricing
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
