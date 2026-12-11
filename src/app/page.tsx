"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { seedSampleLecture } from "@/lib/db";
import LaptopDemo from "@/components/LaptopDemo";

const STEPS = [
  {
    n: "1",
    title: "Upload your lecture",
    body: "Your professor's slides, Word notes, or photos of handouts and the whiteboard.",
  },
  {
    n: "2",
    title: "Get your study guide",
    body: "Meds, hold parameters, critical labs, red flags and exam traps, pulled from your slides.",
  },
  {
    n: "3",
    title: "Quiz until it sticks",
    body: "NCLEX-style multiple choice and SATA. Every answer explained. Missed questions come back.",
  },
];

const COMPARE = [
  {
    course: "Pharmacology",
    generic: "What class of drug is spironolactone?",
    nursely: "A client on spironolactone starts using a salt substitute. What should the nurse do first?",
  },
  {
    course: "Med-Surg",
    generic: "List three symptoms of pulmonary edema.",
    nursely: "Which client should the nurse see first: 2+ ankle edema, or new crackles with SpO₂ 88%?",
  },
  {
    course: "Fundamentals",
    generic: "What does delegation mean in nursing?",
    nursely: "Which tasks can the RN delegate to assistive personnel? Select all that apply.",
  },
];

const FEATURES = [
  { icon: "🗓️", title: "Exam countdown", body: "Add your exam dates and get a daily plan that works around clinical shifts." },
  { icon: "📚", title: "Exam review", body: "Up to 10 lectures in one practice exam before midterms and finals." },
  { icon: "🎯", title: "Quiz my gaps", body: "Every topic rated, then a quick drill on just your weak spots." },
  { icon: "🎧", title: "Listen on your commute", body: "Your study guide read aloud on the drive to clinicals." },
  { icon: "🌸", title: "Learn mode", body: "One topic at a time: a quick lesson, recall cards, then a check question." },
  { icon: "👯", title: "Share with your cohort", body: "Send one link and your classmates take the same quiz." },
];

const FAQ_ITEMS = [
  { q: "What can I upload?", a: "📄 PDFs, PowerPoint, Word, text, and 📷 photos from your phone. Mix them into one lecture." },
  { q: "Are the questions like my real exams?", a: "✅ Yes. NCLEX-style multiple choice and SATA on priority, delegation, hold parameters and safety." },
  { q: "Does it make stuff up?", a: "❌ No. It only uses your lecture, and every rationale names the slide it came from." },
  { q: "Will I see the same questions over and over?", a: "❌ No. New questions come first, then the ones you missed." },
  { q: "Why not just use ChatGPT?", a: "It quizzes definitions from the internet. Nursely quizzes clinical judgment from your professor's slides." },
  { q: "Is there an app?", a: "📱 It's a website that works on any phone or laptop. On iPhone: Share → Add to Home Screen." },
  { q: "What's free?", a: "🎁 Your first lecture: study guide, quiz and flashcards. No card needed." },
];

export default function FrontPage() {
  const router = useRouter();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [seeding, setSeeding] = useState(false);

  const trySample = async () => {
    setSeeding(true);
    const id = await seedSampleLecture();
    router.push(`/lecture/${id}`);
  };

  return (
    <div className="text-ink">
      {/* 1. HERO */}
      <section className="mx-auto max-w-6xl px-5 pt-8 pb-14 sm:pt-14">
        <div className="mx-auto max-w-3xl text-center">
          <span className="eyebrow">Shaped by real nursing students</span>
          <h1 className="mt-5 text-[2.6rem] leading-[1.04] text-ink sm:text-6xl lg:text-[4rem]">
            Study what your professor <span className="hl">actually taught.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg font-semibold leading-relaxed text-ink sm:text-xl">
            Upload your lecture slides and get a study guide, NCLEX-style quizzes and flashcards made{" "}
            <strong className="font-black">only from your material</strong>. Built for nursing students.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/signup" className="btn-pink rounded-full px-9 py-4 text-lg font-extrabold">
              Start free 💗
            </Link>
            <button
              type="button"
              disabled={seeding}
              onClick={trySample}
              className="btn-soft rounded-full px-7 py-4 text-lg font-extrabold"
            >
              {seeding ? "Opening sample…" : "Try a sample lecture"}
            </button>
          </div>
          <p className="mt-4 text-sm font-bold text-ink-soft">First lecture free · No card needed · Works on any phone or laptop</p>
        </div>

        <div className="mt-12 sm:mt-16">
          <LaptopDemo />
        </div>
      </section>

      {/* 2. SHAPED BY STUDENTS */}
      <section className="bg-ink py-10">
        <div className="mx-auto grid max-w-5xl items-center gap-6 px-5 text-white md:grid-cols-[1.3fr_1fr]">
          <h2 className="text-3xl text-white sm:text-4xl">
            Built with nursing students, <span className="text-brand-300">not for a pitch deck.</span>
          </h2>
          <p className="text-[17px] font-semibold leading-relaxed text-white/90">
            Every feature started as a request from a nursing student mid-semester, and a beta group of nursing students
            tests every update before you see it.
          </p>
        </div>
      </section>

      {/* 3. HOW IT WORKS */}
      <section id="how" className="bg-cream py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-center text-4xl text-ink sm:text-5xl">
            Lecture in. <span className="hl">Exam out.</span>
          </h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="card-cute rounded-[1.75rem] bg-white p-7">
                <span className="font-display grid h-12 w-12 place-items-center rounded-full border-[1.5px] border-line bg-brand-300 text-2xl font-extrabold">
                  {s.n}
                </span>
                <h3 className="mt-5 text-2xl font-extrabold text-ink">{s.title}</h3>
                <p className="mt-2 text-[16px] font-semibold leading-relaxed text-ink">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. GENERIC AI VS NURSELY */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="mx-auto max-w-3xl text-center text-4xl text-ink sm:text-5xl">
            Generic AI tests definitions. Your exam tests <span className="hl">clinical judgment.</span>
          </h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {COMPARE.map((item) => (
              <div key={item.course} className="card-cute flex flex-col rounded-[1.75rem] bg-white p-6">
                <span className="text-xs font-black uppercase tracking-[0.14em] text-ink-mute">{item.course}</span>
                <div className="mt-4 rounded-2xl bg-neutral-100 px-4 py-3">
                  <div className="text-xs font-black uppercase tracking-wider text-neutral-500">❌ Generic AI</div>
                  <p className="mt-1 text-[15px] font-semibold text-neutral-500 line-through decoration-neutral-400">{item.generic}</p>
                </div>
                <div className="mt-3 flex-1 rounded-2xl border-[1.5px] border-line bg-mint px-4 py-3">
                  <div className="text-xs font-black uppercase tracking-wider text-ink">✅ Nursely</div>
                  <p className="mt-1 text-[16px] font-extrabold leading-snug text-ink">{item.nursely}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-8 text-center text-lg font-extrabold text-ink">
            Every answer, right and wrong, explained and linked to the slide it came from.
          </p>
        </div>
      </section>

      {/* 5. FULL SEMESTER */}
      <section className="bg-lilac py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-center text-4xl text-ink sm:text-5xl">Built for the whole semester.</h2>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                tabIndex={0}
                className="group card-cute rounded-[1.75rem] bg-white p-6 outline-none transition-transform hover:-translate-y-1 focus-visible:-translate-y-1"
              >
                <div className="flex items-center gap-4">
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border-[1.5px] border-line bg-blush text-3xl">
                    {f.icon}
                  </span>
                  <h3 className="text-2xl font-extrabold leading-tight text-ink">{f.title}</h3>
                </div>
                <p className="mt-4 text-[16px] font-semibold leading-relaxed text-ink md:mt-0 md:max-h-0 md:overflow-hidden md:opacity-0 md:transition-all md:duration-300 md:group-hover:mt-4 md:group-hover:max-h-24 md:group-hover:opacity-100 md:group-focus-visible:mt-4 md:group-focus-visible:max-h-24 md:group-focus-visible:opacity-100">
                  {f.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Q&A */}
      <section id="faq" className="mx-auto max-w-3xl px-5 py-20">
        <h2 className="text-center text-4xl text-ink sm:text-5xl">Questions &amp; answers</h2>
        <div className="mt-10 space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="card-cute overflow-hidden rounded-[1.5rem] bg-white">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left text-[17px] font-extrabold text-ink"
                >
                  <span>{item.q}</span>
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border-[1.5px] border-line text-lg leading-none transition ${
                      isOpen ? "bg-brand-300" : "bg-white"
                    }`}
                  >
                    {isOpen ? "−" : "+"}
                  </span>
                </button>
                {isOpen && <p className="px-6 pb-5 text-[16px] font-semibold leading-relaxed text-ink">{item.a}</p>}
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. FINAL CTA */}
      <section className="mx-auto max-w-4xl px-5 pb-12 text-center">
        <div className="card-cute rounded-[2rem] bg-butter p-9 sm:p-14">
          <h2 className="text-3xl text-ink sm:text-5xl">Tonight&apos;s lecture could be tomorrow&apos;s exam.</h2>
          <p className="mx-auto mt-4 max-w-lg text-[17px] font-bold leading-relaxed text-ink">
            Upload one lecture free. Study guide, quiz and flashcards in a few minutes.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/signup" className="btn-pink rounded-full px-9 py-4 text-lg font-extrabold">
              Start free 💗
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
