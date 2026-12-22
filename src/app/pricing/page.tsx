"use client";
import { useState } from "react";
import Link from "next/link";
import { FREE_VISUAL_MINUTES, PRICING, useStudentProfile, type BillingCycle } from "@/lib/plans";
import { openBillingPortal, startCheckout, useResetOnBackForward } from "@/lib/billing";

const COMPARISON_ROWS = [
  ["Question style", "Generic recall trivia", "NCLEX-style clinical judgment (MC + SATA)"],
  ["Nursing frameworks", "Rarely applies ABCs / delegation", "Built on ABCs, Maslow, Five Rights & CJMM"],
  ["Grounded in YOUR professor's slides", "Often pulls outside internet facts", "Strictly cited to your exact Slide / Page / Photo"],
  ["Rationales", "Short summary of right answer only", "Individual rationale for EVERY option (right & wrong)"],
  ["Nursing study guides", "Plain bullet summary", "Meds tables, Lab ranges, Red flags & NCLEX traps"],
  ["Exam prep tools", "Basic chat & notes", "Exam Review, Quiz My Gaps, Learn Mode & Calendar"],
];

const FAQS = [
  {
    q: "Is Nursely for my nursing school exams or the NCLEX?",
    a: "Nursely is built specifically to help you pass your nursing school course exams (Med-Surg, Pharm, Fundamentals, OB, Peds, Patho). Because nursing faculty write exams in NCLEX style, Nursely turns your professor's exact slides into NCLEX-style clinical judgment questions — while dedicated board prep like UWorld or Archer stays great for licensure.",
  },
  {
    q: "Why is Nursely better than NotebookLM or ChatGPT?",
    a: "NotebookLM and ChatGPT give generic study questions that often sound like college trivia or pull in outside med/lab values your professor never taught. Nursely is engineered around the NCSBN Clinical Judgment Model, ABCs/Maslow prioritization, RN/LPN/AP delegation rules, and requires a slide-cited rationale for every single answer choice.",
  },
  {
    q: "What happens to my lectures and flashcards if I cancel Pro?",
    a: "Nothing is ever deleted! Your account smoothly returns to the Starter plan and all your saved lectures, guides, notes, and flashcards stay right where you left them.",
  },
  {
    q: "Can my nursing study group take my quizzes without paying?",
    a: "Yes! Pro members can share quiz links with classmates, and anyone on the Free Starter plan can take up to 3 shared classmate quizzes with full rationales (each student's score stays private).",
  },
  {
    q: "Are there any hidden usage caps on Pro?",
    a: "Pro comes with a generous monthly AI allowance: enough for dozens of lecture uploads, over a thousand practice questions and plenty of tutor chats every month. If you ever use it all up, the AI pauses until the 1st. Everything you already made keeps working.",
  },
  {
    q: "Can I use Nursely on my iPhone or iPad?",
    a: "Yes! Open Nursely in Safari on your iPhone, tap Share → Add to Home Screen, and it launches full-screen like an app—perfect for snapping whiteboard photos in class or reviewing flashcards before clinicals.",
  },
];

export default function PricingPage() {
  const [cycle, setCycle] = useState<BillingCycle>("yearly");
  const { isPro, account } = useStudentProfile();
  // Until the account loads, a Pro student would look Free: don't show plan buttons or badges yet.
  const loaded = account.loaded;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Came back from Stripe with the Back button: the page is restored as it was, still "One moment…".
  useResetOnBackForward(() => setBusy(false));

  const run = async (action: () => Promise<string | null>) => {
    setBusy(true);
    setError("");
    const err = await action();
    if (err) {
      setError(err);
      setBusy(false);
    }
  };
  const choosePro = () => run(() => startCheckout(cycle));
  // Downgrading = cancelling in the Stripe billing portal.
  const chooseFree = () => run(openBillingPortal);

  return (
    <div className="mx-auto max-w-4xl space-y-12 py-4">
      <section className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-white px-3.5 py-1 text-xs font-bold text-brand-700 shadow-xs">
          🩺 Built exclusively for nursing students
        </span>
        <h1 className="font-display mt-4 text-3xl font-bold tracking-tight text-brand-950 sm:text-4xl">
          One plan.{" "}
          <span className="italic text-brand-600 underline decoration-brand-300 decoration-wavy underline-offset-4">
            Every lecture.
          </span>
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-ink-soft">
          Start free on your first real lecture — no credit card required. Upgrade anytime during exam season and cancel over break.
        </p>

        <div className="mt-6 inline-flex items-center gap-1 rounded-full border border-brand-200 bg-white p-1 shadow-xs">
          <button
            onClick={() => setCycle("monthly")}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
              cycle === "monthly" ? "bg-ink text-white" : "text-ink-soft hover:text-brand-700"
            }`}
          >
            Monthly
          </button>
          <button
            onClick={() => setCycle("yearly")}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
              cycle === "yearly" ? "bg-ink text-white" : "text-ink-soft hover:text-brand-700"
            }`}
          >
            Yearly
            <span className="ml-1.5 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-bold text-brand-700">
              Save {PRICING.pro.savingsPercent}%
            </span>
          </button>
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        {/* Free Card */}
        <div className="card-cute flex flex-col rounded-3xl p-7">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-brand-900">{PRICING.free.name}</h2>
            {loaded && !isPro && (
              <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-700">
                Current plan
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-ink-soft">{PRICING.free.tagline}</p>
          <div className="mt-5 flex items-baseline gap-1">
            <span className="text-4xl font-extrabold text-brand-900">$0</span>
            <span className="text-sm text-ink-soft">/ forever</span>
          </div>
          <p className="mt-1 text-xs text-ink-mute">No credit card required</p>

          <ul className="mt-6 flex-1 space-y-2.5 text-sm text-ink">
            <li>✓ <strong>1 full lecture upload</strong> (PDF, PPTX, Word, or photos)</li>
            <li>✓ Full nursing study guide (Meds, Labs, Priorities, NCLEX focus)</li>
            <li>✓ Up to <strong>20 NCLEX-style questions</strong> (MC &amp; SATA) with every-option rationales</li>
            <li>✓ <strong>25 spaced-repetition flashcards</strong></li>
            <li>✓ <strong>Learn Mode</strong> for any 2 topics in your lecture</li>
            <li>✓ <strong>5 Ask-My-Notes tutor</strong> messages</li>
            <li>✓ Take up to <strong>3 shared classmate quizzes</strong></li>
            <li>✓ <strong>{FREE_VISUAL_MINUTES} minutes of anatomy practice</strong> every day</li>
            <li>✓ A <strong>daily chest</strong> with coins and outfits for your bear</li>
            <li className="text-ink-mute">✕ Multi-lecture Exam Review &amp; Quiz My Gaps</li>
            <li className="text-ink-mute">✕ Full Learn Mode, Listen Audio &amp; Exam Calendar</li>
          </ul>

          <div className="mt-7">
            {!loaded || !isPro ? (
              <Link
                href="/upload"
                className="block w-full rounded-2xl border border-brand-300 bg-brand-50 py-3 text-center text-sm font-bold text-brand-700 hover:bg-brand-100"
              >
                Upload your free lecture →
              </Link>
            ) : (
              <button
                onClick={chooseFree}
                disabled={busy}
                className="w-full rounded-2xl btn-soft py-3 text-sm font-bold text-ink disabled:opacity-50"
              >
                Switch back to Starter
              </button>
            )}
          </div>
        </div>

        {/* Pro Card */}
        <div className="relative flex flex-col card-cute rounded-3xl bg-white p-7">
          <span className="absolute -top-3.5 right-6 rounded-full border-[1.5px] border-line bg-butter px-3.5 py-1 text-xs font-black text-ink">
            💗 Most popular with nursing cohorts
          </span>
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-brand-900">{PRICING.pro.name}</h2>
            {loaded && isPro && (
              <span className="rounded-full bg-lavender-100 px-2.5 py-0.5 text-xs font-bold text-lavender-700">
                ✨ Active
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-ink-soft">{PRICING.pro.tagline}</p>

          <div className="mt-5 flex items-baseline gap-1.5">
            <span className="text-4xl font-extrabold text-brand-700">
              ${cycle === "yearly" ? PRICING.pro.priceYearlyMonthly : PRICING.pro.priceMonthly}
            </span>
            <span className="text-sm text-ink-soft">/ month</span>
          </div>
          <p className="mt-1 text-xs text-brand-700">
            {cycle === "yearly"
              ? `Billed $${PRICING.pro.priceYearlyTotal}/year (save $${(PRICING.pro.priceMonthly * 12 - PRICING.pro.priceYearlyTotal).toFixed(0)} vs. monthly!)`
              : "Billed monthly · cancel anytime in 1 click"}
          </p>

          <ul className="mt-6 flex-1 space-y-2.5 text-sm text-ink">
            <li>💗 <strong>Upload every lecture</strong> (generous monthly AI allowance)</li>
            <li>🩺 Up to <strong>100 fresh NCLEX MC &amp; SATA questions</strong> per lecture</li>
            <li>📚 <strong>Exam Review</strong> — combine up to 10 lectures into one cumulative test</li>
            <li>🦴 <strong>Unlimited anatomy practice</strong> on the 3D body</li>
            <li>🎯 <strong>Quiz My Gaps</strong> &amp; <strong>Review Missed</strong> replay</li>
            <li>🌸 <strong>Learn Mode</strong> — step-by-step clinical mastery per topic</li>
            <li>🎧 <strong>Listen Mode</strong> — hands-free audio study guides for commutes</li>
            <li>🗓️ <strong>Exam Calendar</strong> + daily study plan &amp; countdowns</li>
            <li>📸 Unlimited whiteboard photos, tutor chats &amp; <strong>Shareable Quiz Links</strong></li>
          </ul>

          <div className="mt-7 space-y-2">
            {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}
            <button
              onClick={isPro ? chooseFree : choosePro}
              disabled={busy || !loaded}
              className="btn-pink w-full rounded-2xl py-3 text-sm font-bold disabled:opacity-50"
            >
              {busy || !loaded
                ? "One moment…"
                : isPro
                ? "✨ Future RN Pro Active · Manage billing"
                : cycle === "yearly"
                  ? `Start Future RN Pro — $${PRICING.pro.priceYearlyTotal}/yr`
                  : `Start Future RN Pro — $${PRICING.pro.priceMonthly}/mo`}
            </button>
            <p className="text-center text-[11px] text-ink-mute">
              Cancel anytime in 1 click · Your saved lectures &amp; flashcards always stay put.
            </p>
          </div>
        </div>
      </section>

      {/* Why Nursely vs NotebookLM */}
      <section className="card-cute overflow-hidden rounded-3xl p-6 sm:p-8">
        <div className="mb-5 text-center">
          <h2 className="text-2xl font-extrabold text-brand-900">Why Nursely beats NotebookLM &amp; generic AI</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Generic AI writes trivia. Nursing school tests clinical judgment, safety red flags, and prioritization.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-brand-100 text-xs uppercase tracking-wide text-ink-mute">
                <th className="py-2.5 pr-4">What matters in nursing school</th>
                <th className="py-2.5 pr-4">NotebookLM / Generic AI</th>
                <th className="py-2.5 text-brand-700">Nursely 💗</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-100/70">
              {COMPARISON_ROWS.map(([feat, gen, nursey]) => (
                <tr key={feat}>
                  <td className="py-3 pr-4 font-semibold text-brand-900">{feat}</td>
                  <td className="py-3 pr-4 text-ink-mute">{gen}</td>
                  <td className="py-3 font-medium text-brand-700">{nursey}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQs */}
      <section className="space-y-3">
        <h2 className="text-center text-2xl font-extrabold text-brand-900">Questions nursing students ask</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {FAQS.map((item) => (
            <div key={item.q} className="card-cute rounded-2xl p-5">
              <h3 className="font-bold text-brand-900">{item.q}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
