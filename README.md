# Nursly

> **Official spelling:** **Nursly** (`N-U-R-S-L-Y`).  
> *(Note: the GitHub repository slug is `karkiinos/nursey`, and some older code/internal references still use "Nursey" or "Nursely" — the official product name is **Nursly**.)*

**Nursly** is a study app built exclusively for nursing students. Upload your professor's lecture slides, handouts, Word docs, typed notes, or phone photos of whiteboards and clinical sheets, and Nursly turns them into a complete exam-prep studio grounded **only** in your own class material — with zero generic textbook fluff and zero outside internet hallucinations.

---

## Why Nursly Exists (vs. Generic AI / NotebookLM)

Generic AI tools summarize slides into walls of text and write vocabulary trivia (*"What class of drug is spironolactone?"*). Nursing school exams (Med-Surg, Pharm, Fundamentals, OB, Peds, Psych, HESI, ATI, and the Next Generation NCLEX-RN) don't test rote definitions — they test **clinical judgment, prioritization, delegation, hold parameters, and client safety**.

Nursly is engineered from the ground up around how nursing faculty actually write exams and how nursing students actually study:
- **Strict source grounding:** Every study-guide bullet, flashcard, tutor answer, and quiz rationale comes strictly from the uploaded lecture and cites the exact `Slide N`, `Page N`, or `Photo N` (one tap opens that source slide).
- **Clinical cram-sheet study guides (not generic summaries):** Opens with a **Clinical Big Picture** + 3-tile **Bedside Snapshot** (*The "Why"*, *What kills first*, *#1 Bedside rule*), **Expected vs. Report Immediately** side-by-side cards, and a **Compare & Contrast** exam matrix — plus Medications, Labs & Critical Thresholds, Priorities & Red Flags, NCLEX-Style Traps, and Memory Hooks.
- **Exam-grade MC & SATA questions:** Written at the application/analysis level using the **NCSBN 2026 NCLEX-RN Client Needs** blueprint, the **NCSBN Clinical Judgment Measurement Model (NCJMM)**, and **7 real nursing exam trap archetypes** (Two-Right-Answers priority, Call-the-Provider trap, Assess-vs-Implement, Expected-vs-Unexpected, Further Teaching Required negative stems, Evolving Clinical Trends, and RN/LPN/AP Scope of Practice).
- **Per-option rationales + psychometric filtering:** Every answer choice (right *and* wrong) gets its own slide-cited rationale explaining *mechanism → cue → nursing action*, plus an automated filter (`src/lib/quality.ts`) that removes near-duplicate stems, penalizes giveaway wording/length bias, and shuffles option order.
- **Designed to feel warm and approachable:** Cute pastel "made with love" Canva-inspired UI (Blush Rose, Lavender Cloud, Peach Cream, and Scrub Mint themes), readable typography, color-blocked cards, and iPhone **Add to Home Screen** support.

---

## Features

- **Multi-format Lecture Upload & Camera Flow:** Upload `.pdf`, `.pptx` (including speaker notes and embedded images), `.docx`, `.txt`, or snap photos/screenshots of whiteboards and clinical handouts. Add more photos to an existing lecture anytime.
- **Clinical Study Guide:**
  - *Clinical Big Picture* + 3-tile *Bedside Snapshot* (*The "Why"*, *What kills first*, *#1 Bedside rule*)
  - *Expected vs. Report Immediately* (mint vs. peach side-by-side comparison)
  - *Compare & Contrast* side-by-side exam matrix
  - *Priorities & Red Flags*, *Medications*, *Labs & Clinical Thresholds*, *How Your Professor Will Test This*, *High-Yield Exam Points*, *Nursing Process & Bedside Care*, *Core Definitions*, and *Memory Hooks*
  - **Listen (Read-Aloud):** Reads the guide aloud with device voices and highlights each section as you commute.
- **NCLEX-Style Quizzes (MC & SATA):**
  - Choose 10 / 15 / 20 / 25 questions, exact SATA count, specific topics, or a custom focus.
  - Unseen questions come first, then missed ones; flagged questions are permanently removed.
  - **Review Missed** replay mode, **Topic Map** (*Solid* / *Getting there* / *Needs work*), and **Quiz My Gaps**.
- **Learn Mode:** Master one lecture topic at a time (Clinical Pearl → Rapid Recall Cards → NCLEX Judgment Check).
- **Spaced-Repetition Flashcards:** SM-2 scheduling (*Again / Hard / Good / Easy*) per lecture or across all lectures.
- **Ask My Notes (Grounded Clinical Tutor):** Chat tutor that answers strictly from your uploaded slides, builds comparison tables, and cites slide numbers.
- **Today & Exam Calendar:** Track syllabus exam dates, link lectures to each exam, and see daily countdowns.
- **Cumulative Exam Review:** Combine multiple lectures into a single mixed practice exam.
- **Cohort Quiz Share Links:** Share a quiz link with classmates while keeping everyone's scores private.
- **Free Dosage Calculation Practice:** Built-in nursing dosage math practice (`/dosage`).
- **Built-in Sample Lecture & Preview Mode:** Explore the full app end-to-end with a medically grounded Cardiac Pharmacology (Diuretics & Heart Failure) sample lecture even before connecting an AI API key.

---

## Tech Stack & Architecture

- **Framework:** Next.js 15 (App Router) + React 19 + Tailwind CSS 4 + TypeScript
- **Local Storage:** Browser IndexedDB via Dexie (`src/lib/db.ts`) — fast, private, per-device storage (no external database required)
- **AI Engine:** Anthropic Claude via `@anthropic-ai/sdk` (`src/lib/ai.ts`) with Zod structured outputs (`src/lib/schemas.ts`), prompt caching on extracted lecture notes, and server-side fallbacks
- **Core Files:**
  - `src/lib/prompts.ts` — Nursing item-writing rules, 7 exam trap archetypes, clinical study guide & tutor prompts
  - `src/lib/schemas.ts` — Zod schemas for quizzes, clinical study guides, and flashcards
  - `src/lib/quality.ts` — Automated psychometric filter (deduplication, length/absolute-word bias checks, citation scoring, option shuffling)
  - `src/lib/convert.ts` — PDF, image, PPTX (JSZip + speaker notes/images), and DOCX (mammoth) extraction
  - `src/app/api/{extract,guide,quiz,flashcards,chat}/route.ts` — Server-side AI endpoints
  - `src/components/GuideView.tsx` — Clinical cram-sheet study guide renderer & read-aloud player
  - `src/lib/demo.ts` — Built-in Cardiac Pharmacology sample lecture & Preview Mode fallback
  - `RESEARCH.md` — Detailed nursing exam & study guide pedagogy notes
  - `HANDOFF.md` — Session handoff notes for continuing development

---

## Run Locally

1. Install [Node.js](https://nodejs.org) 20 or newer.
2. Clone the repository and install dependencies:
   ```bash
   npm install
   ```
3. *(Optional for live AI generation)* Get an Anthropic API key at https://console.anthropic.com, copy `.env.example` to `.env.local`, and set `ANTHROPIC_API_KEY=`. Without a key, Nursly runs in Preview Mode with the full sample lecture.
4. Start the dev server:
   ```bash
   npm run dev
   ```
5. Open http://localhost:3000.

> **Note:** Don't run `npm run build` while `npm run dev` is running — they share the `.next` directory.

---

## Deploying to Vercel (Use on iPhone)

1. Import this repository into [Vercel](https://vercel.com).
2. Add `ANTHROPIC_API_KEY` (and optional `APP_PASSWORD` to password-lock the app via `src/middleware.ts`) under **Settings → Environment Variables**.
3. On iPhone, open the deployed URL in Safari → Share → **Add to Home Screen** to run Nursly full-screen like a native app.

*Free Vercel plan notes:* Server requests are limited to ~4.5 MB (large slide decks work best locally or with blob storage) and each AI step must finish within 5 minutes. Data is stored per device in IndexedDB.

---

## Estimated AI Cost

Each lecture is extracted once, then the study guide, quizzes, flashcards, and tutor reuse the lecture from Anthropic's prompt cache. With the default model (`claude-opus-5-5`), expect roughly $0.15–$0.60 to process a typical lecture and a few cents per additional quiz. Set `NURSEY_MODEL=claude-sonnet-5-5` in `.env.local` to roughly halve that.
