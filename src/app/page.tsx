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
    a: "Yes. Every item is written at the application and analysis level using the NCSBN Clinical Judgment Model (recognize cues → analyze → prioritize → act → evaluate), ABCs, Maslow, and Five Rights of Delegation — with both multiple choice and SATA.",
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

const STEPS = [
  {
    n: "1",
    title: "Upload your lecture",
    body: "Drop your professor's slide deck, Word notes, or snap photos of handouts & whiteboards right from your phone.",
    tile: "bg-mint",
    tags: [".pdf", ".pptx", ".docx", ".txt", "📷 photos"],
  },
  {
    n: "2",
    title: "Shape your quiz",
    body: "Pick how many questions, how many SATA, which topics, or type a custom focus like “just the cardiac meds”.",
    tile: "bg-lilac",
    tags: ["10", "15", "20", "SATA ×5", "Pharm"],
  },
  {
    n: "3",
    title: "Get the study guide too",
    body: "Structured the way nursing exams test: medication tables, critical lab values, safety red flags and NCLEX traps.",
    tile: "bg-butter",
    tags: ["💊 Meds", "🧪 Labs", "🚩 Red flags"],
  },
  {
    n: "4",
    title: "Miss it, then master it",
    body: "Replay only the questions you missed, drill weak topics on your Topic Map, and lock it in with flashcards.",
    tile: "bg-peach",
    tags: ["Round 2", "Topic map", "Flashcards"],
  },
];

const COMPARE = [
  {
    course: "Pharmacology",
    generic: "“What class of drug is spironolactone?”",
    nursey: "“A client on spironolactone starts using a potassium salt substitute. Which action should the nurse take first?”",
    why: "Tests real safety traps, hold parameters, and drug interactions instead of vocabulary.",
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
    why: "Drills RN vs. LPN vs. AP scope (never delegate Evaluation, Assessment, Teaching).",
  },
  {
    course: "OB / Peds & Patho",
    generic: "“Summarize slide 8 in bullet points.”",
    nursey: "Med cards, critical lab ranges, safety red flags & NCLEX-style focus pulled strictly from your deck.",
    why: "Turns messy 70-slide decks into cute, scannable study sheets you actually want to review.",
  },
];

const FEATURES = [
  { icon: "🗓️", tag: "Today", title: "Today & exam calendar", body: "Add syllabus exam dates, link lectures to each test, and wake up to a clear daily checklist with countdowns.", tile: "bg-sky" },
  { icon: "📚", tag: "Pro", title: "Exam review", body: "Combine up to 10 lectures into one cumulative practice exam, with unseen and missed questions first.", tile: "bg-lilac" },
  { icon: "🎯", tag: "Pro", title: "Topic map & quiz my gaps", body: "Every topic graded Solid, Getting There, or Needs Work, then a 10-question drill on your shaky spots.", tile: "bg-mint" },
  { icon: "🎧", tag: "Pro", title: "Listen on your commute", body: "Tap Listen to have your study guide read aloud, with highlighting, on the drive to clinicals.", tile: "bg-peach" },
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
    <div className="text-ink">
      {/* 1. HERO */}
      <section className="mx-auto max-w-6xl px-5 pt-8 pb-16 sm:pt-12 sm:pb-24">
        <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <h1 className="text-[2.5rem] leading-[1.05] text-ink sm:text-6xl lg:text-[3.6rem]">
              Nursey: study what your professor{" "}
              <span className="relative whitespace-nowrap">
                actually taught
                <svg className="absolute -bottom-2 left-0 h-3 w-full text-brand-500" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden>
                  <path d="M2 8 Q 50 2 100 7 T 198 5" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-lg leading-[1.7] text-ink sm:text-[1.2rem]">
              A study app built only for nursing school. Upload your professor&apos;s lecture slides, notes, or photos of
              handouts and the whiteboard, and Nursey turns them into a <span className="hl">complete exam prep studio</span>:
              a study guide, NCLEX-style quizzes, flashcards and a tutor that only uses your material.
            </p>

            <div className="mt-6 flex max-w-xl flex-wrap gap-2.5">
              <span className="chip">Nursing students</span>
              <span className="chip">NCLEX-style</span>
              <span className="chip">Works on iPhone (Add to Home Screen)</span>
              <span className="chip">Like NotebookLM, but for nursing</span>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/signup" className="btn-pink rounded-full px-8 py-3.5 text-base font-extrabold">
                Start free 💗
              </Link>
              <button
                type="button"
                disabled={seeding}
                onClick={trySample}
                className="btn-soft rounded-full px-6 py-3.5 text-base font-extrabold"
              >
                {seeding ? "Opening sample…" : "🩺 Try a sample lecture"}
              </button>
            </div>
            <p className="mt-4 text-sm font-semibold text-ink-soft">
              Your first lecture is free, quiz and study guide included. No card needed.
            </p>
          </div>

          <HeroDemoCard />
        </div>
      </section>

      {/* 2. FRAMING BAND (plum block) */}
      <section className="bg-ink py-7 text-center">
        <p className="font-display mx-auto max-w-3xl px-5 text-lg font-bold text-white sm:text-2xl">
          NCLEX-style practice made <span className="text-brand-300">only</span> from your own lectures. ✿
        </p>
      </section>

      {/* 3. HOW IT WORKS */}
      <section id="how" className="bg-cream py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="max-w-xl">
            <span className="eyebrow">How it works</span>
            <h2 className="mt-4 text-4xl text-ink sm:text-5xl">
              Lecture in. <span className="hl">Exam out.</span>
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {STEPS.map((s) => (
              <div key={s.n} className="card-cute overflow-hidden rounded-[1.75rem]">
                <div className={`${s.tile} flex items-center gap-4 border-b-2 border-ink px-6 py-4`}>
                  <span className="font-display grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-ink bg-white text-xl font-extrabold">
                    {s.n}
                  </span>
                  <h3 className="text-xl font-extrabold">{s.title}</h3>
                </div>
                <div className="px-6 py-5">
                  <p className="text-[15px] leading-relaxed text-ink-soft">{s.body}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {s.tags.map((t) => (
                      <span key={t} className="rounded-full bg-brand-100 px-3 py-1 text-xs font-extrabold text-ink">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. RECEIPTS (color-blocked split) */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-5">
          <span className="eyebrow">No hand-waving</span>
          <h2 className="mt-4 max-w-2xl text-4xl text-ink sm:text-5xl">Every answer comes with receipts.</h2>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <div className="card-cute rounded-[1.75rem] p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-mint px-3 py-1 text-xs font-black text-ink">✓ Hold furosemide (K⁺ 2.9)</span>
                <span className="tag">See Slide 4</span>
              </div>
              <p className="mt-4 text-[15px] leading-relaxed text-ink">
                <strong className="font-black">Correct.</strong> Furosemide is a potassium-wasting loop diuretic; giving it when
                K⁺ is already low (&lt; 3.5 mEq/L) risks dangerous dysrhythmias and digoxin toxicity.
              </p>
              <div className="mt-4 space-y-2 text-sm font-semibold">
                <div className="tile tile-mint">✓ A: Follow up — K⁺ 2.9 risks dysrhythmia</div>
                <div className="tile tile-blush text-ink-soft">✕ B: Expected — 2+ edema is why Lasix is ordered</div>
              </div>
            </div>

            <div className="card-cute rounded-[1.75rem] bg-lilac p-6">
              <div className="text-xs font-black uppercase tracking-[0.14em]">📌 Slide 4 · your lecture deck</div>
              <ul className="mt-4 space-y-2.5 text-[15px]">
                <li className="tile bg-white/70">Check baseline &amp; daily <strong>K⁺, Mg²⁺, BUN, creatinine</strong> and BP</li>
                <li className="tile bg-butter font-bold">Hold &amp; notify HCP if K⁺ &lt; 3.5 mEq/L, SBP &lt; 90, or UOP &lt; 30 mL/hr</li>
                <li className="tile bg-white/70">Push IV slowly (≤ 20 mg/min) to prevent ototoxicity</li>
              </ul>
            </div>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-3">
            <div className="rounded-[1.75rem] bg-butter p-6">
              <h3 className="text-lg font-extrabold">A rationale for every choice</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
                Not just why the right answer works: why each distractor is expected, the wrong order, or out of scope.
              </p>
            </div>
            <div className="rounded-[1.75rem] bg-mint p-6">
              <div className="font-display text-5xl font-extrabold">0</div>
              <h3 className="mt-1 text-lg font-extrabold">Outside question banks</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
                Built strictly from your professor&apos;s slides, lab cutoffs, and emphasis. Never random internet trivia.
              </p>
            </div>
            <div className="rounded-[1.75rem] bg-sky p-6">
              <h3 className="text-lg font-extrabold">Ask your notes anything</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
                A tutor that connects patho → cues → nursing action and cites the exact slide.
              </p>
              <div className="mt-3 rounded-2xl bg-white/80 px-3 py-2 text-sm font-semibold">
                &ldquo;Make a table of loop vs. K⁺-sparing diuretics&rdquo;
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. WHY NOT NOTEBOOKLM */}
      <section className="bg-cream py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="max-w-2xl">
            <span className="eyebrow">Why not NotebookLM or ChatGPT?</span>
            <h2 className="mt-4 text-4xl text-ink sm:text-5xl">
              Generic AI tests definitions. Nursing school tests <span className="hl">clinical judgment.</span>
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {COMPARE.map((item) => (
              <div key={item.course} className="card-cute rounded-[1.75rem] p-6">
                <span className="chip text-xs">{item.course}</span>
                <div className="mt-4 rounded-2xl bg-neutral-100 px-4 py-3 text-sm text-neutral-500">
                  <strong className="font-extrabold text-neutral-600">Generic AI:</strong> {item.generic}
                </div>
                <div className="mt-2.5 rounded-2xl bg-brand-100 px-4 py-3 text-sm font-semibold text-ink">
                  <strong className="font-black">Nursey 💗</strong> {item.nursey}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">{item.why}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. LEARN MODE */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="card-cute grid items-center gap-8 overflow-hidden rounded-[2rem] bg-lilac p-7 sm:p-10 lg:grid-cols-2">
            <div>
              <span className="chip text-xs">🌸 Learn mode · new</span>
              <h2 className="mt-4 text-3xl text-ink sm:text-4xl">Learn it before you&apos;re quizzed on it.</h2>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
                Not ready for a full exam yet? Learn Mode breaks your lecture into bite-sized topics: clinical snapshot →
                quick recall cards → an instant NCLEX check.
              </p>
              <p className="mt-3 text-sm font-extrabold text-ink">
                Free accounts get 2 topics per lecture. Pro unlocks every topic.
              </p>
            </div>

            <div className="rounded-[1.5rem] border-2 border-ink bg-white p-5">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span>Topic 1 of 4 · Loop diuretics</span>
                <span className="rounded-full bg-mint px-2.5 py-0.5">Step 1 → 2 → 3</span>
              </div>
              <div className="mt-4 space-y-2.5 text-sm">
                <div className="tile tile-butter">
                  <strong className="font-black">Clinical pearl:</strong> Never push IV furosemide faster than 20 mg/min, and
                  hold if K⁺ &lt; 3.5.
                </div>
                <div className="tile tile-blush flex items-center justify-between font-bold">
                  <span>Quick recall: 3 cards ready</span>
                  <span>Flip →</span>
                </div>
                <div className="tile tile-mint flex items-center justify-between font-bold">
                  <span>NCLEX check: 2 questions</span>
                  <span>Mastered 💗</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. BEYOND THE QUIZ */}
      <section className="pb-20">
        <div className="mx-auto max-w-6xl px-5">
          <span className="eyebrow">Beyond the quiz</span>
          <h2 className="mt-4 text-4xl text-ink sm:text-5xl">Built for the full semester.</h2>

          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className={`card-cute rounded-[1.75rem] ${f.tile} p-6`}>
                <div className="flex items-center justify-between">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl border-2 border-ink bg-white text-2xl">{f.icon}</span>
                  <span className="chip px-3 py-1 text-[11px] uppercase tracking-wider">{f.tag}</span>
                </div>
                <h3 className="mt-4 text-xl font-extrabold">{f.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. PEER SHARING */}
      <section className="pb-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="grid items-center gap-8 rounded-[2rem] bg-ink p-8 text-white sm:p-12 md:grid-cols-[1.2fr_0.8fr]">
            <div>
              <span className="inline-block rounded-full bg-brand-300 px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] text-ink">
                Study groups, minus the group project
              </span>
              <h2 className="mt-4 text-3xl text-white sm:text-4xl">One link shares the whole quiz.</h2>
              <p className="mt-3 text-[15px] leading-relaxed text-white/80">
                Send one Nursey link to your cohort group chat. Classmates take the exact same professor-specific questions
                and read every rationale without uploading anything, and everyone&apos;s score stays private.
              </p>
            </div>
            <div className="rounded-[1.5rem] bg-blush p-5 text-ink">
              <div className="font-extrabold">👯‍♀️ Cohort study link</div>
              <div className="mt-3 truncate rounded-xl border-2 border-ink bg-white px-3 py-2 font-mono text-xs font-bold">
                nursey.app/share#q=cardiac-pharm-exam2
              </div>
              <div className="mt-3 flex justify-between text-xs font-bold text-ink-soft">
                <span>✓ 3 free classmate quizzes</span>
                <span>✓ Private scores</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. FAQ */}
      <section id="faq" className="mx-auto max-w-3xl px-5 pb-20">
        <div className="text-center">
          <span className="eyebrow">Fair questions</span>
          <h2 className="mt-4 text-4xl text-ink">Before you ask.</h2>
        </div>

        <div className="mt-10 space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className={`card-cute overflow-hidden rounded-[1.5rem] ${isOpen ? "bg-white" : ""}`}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left font-extrabold text-ink"
                >
                  <span className="text-[15px] sm:text-base">{item.q}</span>
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-ink text-lg leading-none transition ${
                      isOpen ? "bg-brand-300" : "bg-white"
                    }`}
                  >
                    {isOpen ? "−" : "+"}
                  </span>
                </button>
                {isOpen && <p className="px-6 pb-5 text-[15px] leading-relaxed text-ink-soft">{item.a}</p>}
              </div>
            );
          })}
        </div>

        <div className="mt-6 text-center">
          <Link href="/faq" className="text-sm font-extrabold text-ink underline decoration-brand-500 decoration-2 underline-offset-4">
            Read all FAQs →
          </Link>
        </div>
      </section>

      {/* 10. FINAL CTA */}
      <section className="mx-auto max-w-4xl px-5 pb-8 text-center">
        <div className="card-cute rounded-[2rem] bg-butter p-9 sm:p-14">
          <h2 className="text-3xl text-ink sm:text-5xl">Tonight&apos;s lecture could be tomorrow&apos;s exam.</h2>
          <p className="mx-auto mt-4 max-w-lg text-[15px] font-semibold leading-relaxed text-ink-soft">
            Your first lecture is free: NCLEX-style quiz, slide-cited rationales, study guide, and flashcards. No card needed.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/signup" className="btn-pink rounded-full px-8 py-3.5 text-base font-extrabold">
              Start free with one upload
            </Link>
            <Link href="/pricing" className="btn-soft rounded-full px-6 py-3.5 text-base font-extrabold">
              See pricing
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
