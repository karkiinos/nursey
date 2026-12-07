# Handoff notes for the next AI assistant

Read this first, then README.md and RESEARCH.md.

## What this is
Nursey: a personal study app for a nursing student. She uploads lecture slides/notes/photos and gets NCLEX-style quizzes (multiple choice + select-all-that-apply) with a rationale for every option, a nursing study guide, flashcards, a tutor chat, a topic map and exam review. It recreates the functionality of sturse.com (not its code or branding) and adds a camera/photo flow.

## Status
- All features are built. `npx tsc --noEmit` and `npx eslint src` pass; `npm run build` succeeded.
- UI was tested in a browser with hand-made sample data (library, study guide, citation pop-up, quiz player, results, review missed, topic map, flashcards, upload page, phone layout).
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
