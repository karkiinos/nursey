"use client";
import { useState } from "react";
import Link from "next/link";
import { PRICING } from "@/lib/plans";

type Category = "All" | "What it is" | "Beyond the quiz" | "Pricing" | "Accuracy" | "The app";

const ALL_FAQS: { cat: Exclude<Category, "All">; q: string; a: string }[] = [
  {
    cat: "What it is",
    q: "Is Nursey for my nursing school exams or the NCLEX?",
    a: "Nursey is built for your individual nursing school course exams (Med-Surg, Pharm, Fundamentals, OB, Peds, Patho, Psych). Because nursing faculty model course exams on the NCLEX, Nursey turns your professor's exact lectures into NCLEX-style MC & SATA questions.",
  },
  {
    cat: "What it is",
    q: "Why is Nursey better than NotebookLM or ChatGPT?",
    a: "General AI tools produce recall trivia and often pull outside lab values or drug doses your professor never taught. Nursey is engineered around NCSBN Clinical Judgment (CJMM), ABCs, Maslow, RN/LPN/AP delegation, and slide-cited rationales for every single option.",
  },
  {
    cat: "Accuracy",
    q: "How does Nursey avoid AI hallucinations?",
    a: "Every question, answer choice, rationale, medication card, and lab value is grounded exclusively in the lecture files you upload. Each rationale cites the exact Slide, Page, or Photo so you can verify it in one tap.",
  },
  {
    cat: "Accuracy",
    q: "Can Nursey read diagrams, tables, and whiteboard photos?",
    a: "Yes! PDFs, PowerPoint decks (including speaker notes and embedded images), Word docs, and phone photos of handouts or whiteboards are all read so diagrams and lab charts make it into your study guide and quizzes.",
  },
  {
    cat: "Beyond the quiz",
    q: "What is Learn Mode?",
    a: "Learn Mode teaches your lecture one topic at a time before you take a full quiz: Clinical Snapshot -> Quick Recall Cards -> NCLEX Clinical Check. Free accounts can try 2 topics per lecture; Pro unlocks every topic.",
  },
  {
    cat: "Beyond the quiz",
    q: "How does classmate quiz sharing work?",
    a: "Pro members can generate a share link from any quiz results page. Classmates can take the exact same questions with full rationales without uploading slides — and each student's score stays private.",
  },
  {
    cat: "Beyond the quiz",
    q: "How does Exam Review work?",
    a: "Exam Review (Pro) lets you combine up to 10 lectures into a single cumulative test (25, 50, 75, or 100 questions), prioritizing questions you haven't seen yet and ones you previously missed.",
  },
  {
    cat: "Pricing",
    q: "What do I get on the Free Starter plan?",
    a: "Your first full lecture is free forever with no credit card required: full nursing study guide, up to 20 NCLEX-style MC & SATA questions with every-option rationales, 25 flashcards, 2 Learn Mode topics, 5 Ask-My-Notes tutor chats, and up to 3 shared classmate quizzes.",
  },
  {
    cat: "Pricing",
    q: "How much is Future RN Pro, and can I cancel over break?",
    a: `Future RN Pro is $${PRICING.pro.priceMonthly}/month or $${PRICING.pro.priceYearlyTotal}/year ($${PRICING.pro.priceYearlyMonthly}/mo — save ${PRICING.pro.savingsPercent}%). Cancel anytime in one click; your saved lectures, guides, and flashcards stay put.`,
  },
  {
    cat: "The app",
    q: "Will I see the same questions repeated?",
    a: "Unseen questions always come first, followed by missed questions. Pro supports up to 100 fresh non-repeating questions per lecture, and flagging a bad question removes it permanently.",
  },
  {
    cat: "The app",
    q: "Can I use Nursey on my iPhone or iPad?",
    a: "Yes! Nursey is mobile-friendly and supports snapping whiteboard/handout photos straight from your phone camera. On iPhone, tap Share -> Add to Home Screen in Safari for an app-like experience.",
  },
];

const CATS: Category[] = ["All", "What it is", "Beyond the quiz", "Pricing", "Accuracy", "The app"];

export default function FaqPage() {
  const [cat, setCat] = useState<Category>("All");
  const visible = cat === "All" ? ALL_FAQS : ALL_FAQS.filter((f) => f.cat === cat);

  return (
    <div className="mx-auto max-w-3xl space-y-8 py-4">
      <div className="text-center">
        <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand-600">FAQ</div>
        <h1 className="font-display mt-2 text-3xl font-bold text-brand-950 sm:text-4xl">
          Fair questions, honest answers.
        </h1>
        <p className="mt-2 text-sm text-[#6b4658]">
          Everything nursing students ask before uploading their first lecture.
        </p>

        <div className="mt-5 flex flex-wrap justify-center gap-1.5">
          {CATS.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                cat === c
                  ? "bg-brand-600 text-white"
                  : "border border-brand-200 bg-white text-[#6b4658] hover:bg-brand-50"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {visible.map((item) => (
          <div key={item.q} className="card-cute rounded-3xl p-5">
            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-700">
              {item.cat}
            </span>
            <h2 className="mt-2 font-bold text-brand-950">{item.q}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#6b4658]">{item.a}</p>
          </div>
        ))}
      </div>

      <div className="card-cute rounded-3xl bg-gradient-to-r from-brand-50 via-white to-lavender-50 p-6 text-center">
        <h2 className="font-display text-2xl font-bold text-brand-950">Ready to try it on your own slides?</h2>
        <p className="mt-1 text-sm text-[#6b4658]">Your first lecture is free — no credit card required.</p>
        <Link href="/signup" className="btn-pink mt-4 inline-block rounded-full px-6 py-2.5 text-sm font-bold">
          Start free ✨
        </Link>
      </div>
    </div>
  );
}
