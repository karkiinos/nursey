# Handoff notes for the next AI assistant

Read this first, then README.md and RESEARCH.md.

## What this is
**Nursly** (official spelling: **N-U-R-S-L-Y**; repo slug is currently `karkiinos/nursey`): a personal study app for nursing students. Upload lecture slides/notes/photos and get NCLEX-style quizzes (multiple choice + select-all-that-apply) with a slide-cited rationale for every option, a clinical cram-sheet study guide, flashcards, a grounded tutor chat, a topic map, Learn Mode, calendar, and exam review.

## Status
- All features are built. `npx tsc --noEmit`, `npx eslint src`, and `npm run build` pass.
- **UI Redesign ("Canva with love" pastel theme)**: Rebuilt `globals.css`, `layout.tsx` (Poppins + Nunito), landing page (`page.tsx` + interactive `HeroDemoCard.tsx`), floating pill `Navbar`, `AppShell` sidebar, `GuideView`, and quiz player with bubblegum-pink polka-dot canvas, plum-ink (`#3b2240`) borders, offset raised shadows, yellow highlighter accents, and soft pastel color-blocking (mint/lilac/butter/peach/sky).
- **Clinical Study Guide Overview & Exam-Grade Question Engine**:
  - Replaced the generic "This lecture covers..." overview with a structured **Clinical Big Picture** + 3-tile **Bedside Snapshot** (*The "Why"*, *What kills first*, *#1 Bedside rule*), **Expected vs. Report Immediately** side-by-side cards, and a **Compare & Contrast** exam matrix (`schemas.ts`, `prompts.ts`, `GuideView.tsx`).
  - Upgraded `src/lib/prompts.ts` with the **7 Real Nursing Exam Trap Archetypes** (Two-Right-Answers priority, Call-the-Provider trap, Assess-vs-Implement, Expected-vs-Unexpected, Further Teaching Required negative stems, Evolving Clinical Trends, and Delegation / Same-Class Drug Swaps) + strict anti-giveaway distractor rules.
  - Upgraded `src/lib/quality.ts` with near-duplicate stem deduplication, tighter length-bias & absolute-word giveaway checks, pure-recall penalties, rationale citation scoring, and automatic option shuffling to remove LLM answer-position bias.
  - Refreshed the built-in sample lecture (`src/lib/demo.ts` + auto-upgrade in `src/lib/db.ts`) with 10 realistic nursing-exam questions and clean clinical unicode (`K⁺`, `≥`, `≤`, `SpO₂`).
- **NOT yet tested with real AI calls**: no API key was available. First job: add a key, upload a real lecture, and check the quality of the questions, study guide and flashcards. Tune `src/lib/prompts.ts` based on what comes out.

## Stack
- Next.js 15 (App Router) + React 19 + Tailwind 4, TypeScript.
- Data lives in the browser (IndexedDB via Dexie): `src/lib/db.ts`. No server database, no login.
- AI: Anthropic Claude via `@anthropic-ai/sdk` (server-side only). Default model `claude-opus-5-5`, override with `NURSEY_MODEL`. Uses structured outputs (`betaZodOutputFormat`), prompt caching on the lecture text, and server-side refusal fallbacks (`server-side-fallback-2026-07-01`, `fallbacks: "default"`).
- `package.json` has an `overrides` pin for `magic-string@^0.30` because Node 22.11 can't `require()` the newer ESM-only version that Tailwind pulls in. Keep it unless Node is upgraded to 22.12+.

## Map of the code
- `src/lib/prompts.ts`: THE important file. Nursing item-writing rules (NCLEX Client Needs, clinical judgment model, stem patterns, prioritization/delegation logic, option and rationale rules) plus the instructions for extraction, guide, quiz, flashcards and tutor.
- `src/lib/schemas.ts`: zod schemas for questions, guide and flashcards.
- `src/lib/ai.ts`: Claude client, `generateText`, `generateJSON`, error messages.
- `src/lib/convert.ts`: turns uploads into model input (PDF and images go straight to the model; PPTX unpacked with JSZip including speaker notes and images; DOCX via mammoth).
- `src/app/api/{extract,guide,quiz,flashcards,chat}/route.ts`: the AI endpoints.
- `src/lib/client.ts`: upload pipeline (extract → guide → first quiz + flashcards), add photos, retry, question/card generation (batches of 20, avoids repeating existing stems).
- `src/lib/study.ts`: question selection (unanswered → missed → least seen), missed-question replay, weak topics, exam review, SM-2 flashcard scheduling.
- Pages: `src/app/page.tsx` (library), `upload/`, `lecture/[id]/` (tabs), `quiz/[id]/` (player + results), `review/` (exam review), `cards/` (all flashcards).
- Components: `GuideView.tsx` (guide + read-aloud), `Flashcards.tsx`, `LectureTabs.tsx` (quiz setup, topic map, tutor, my notes, sources/photos), `Source.tsx` (markdown + clickable "Slide N" citations).
- `src/middleware.ts`: optional password lock via `APP_PASSWORD`.

## Run
```
npm install
copy .env.example .env.local   (then set ANTHROPIC_API_KEY)
npm run dev
```
Don't run `npm run build` while `npm run dev` is running; they share the `.next` folder.

## Ideas not built yet
- Quiz share links (needs a small server database, e.g. Supabase).
- Syllabus/exam calendar ("Today" page).
- "Learn" mode: teach one topic at a time with checks, then questions.
- Sync between phone and laptop (data is per device today).
- Large uploads on Vercel's free plan (4.5 MB request limit): upload to blob storage first, or use the Anthropic Files API.

## Switching the app to Gemini's API (optional)
Only `src/lib/ai.ts` and `src/app/api/chat/route.ts` call Claude. To use Google's Gemini API instead, replace those with the Google Gen AI SDK (`@google/genai`), keep the same function signatures (`generateText`, `generateJSON`), convert the zod schemas to JSON schema for Gemini's `responseSchema`, and map content blocks in `convert.ts` (PDF/image base64 → inline data parts). Prompts can stay as they are.
