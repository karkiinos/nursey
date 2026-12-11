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
- **"Generic output" fix (Dec 2026, Claude)**. Students reported generic questions, overviews and study guides. Causes and fixes:
  - `client.ts` used to treat ANY error containing "500"/"credit"/"authentication" as "AI not connected" and silently load the canned cardiac-pharm demo pack (`demo.ts`), so many students got the same furosemide questions whatever they uploaded. Now only a missing/invalid API key triggers preview mode; every other failure shows an error with Retry (out-of-credit has its own message in `ai.ts`).
  - Questions are generated with `QuestionDraftSchema` (`schemas.ts`): the model writes `lecture_fact` (one specific fact + slide) and `trap` BEFORE the stem, so each item hinges on something only this lecture teaches. The fact is shown to the student after checking ("From your lecture").
  - `prompts.ts` has a SPECIFICITY section (generic vs. specific examples, banned filler like "monitor the client closely"), and `courseFocus(course)` tailors questions/guide/cards to Pharm, OB, Peds, Psych, Fundamentals, Critical Care, Community, Leadership, Med-Surg.
  - New quiz batches get a coverage plan (`buildCoverage` in `client.ts`): least-tested topics, slides no question has cited, and facts already tested.
  - `quality.ts` drops items whose lecture_fact isn't in the notes and penalizes stems without lecture vocabulary, boilerplate options, and invented numbers in correct answers.
  - Guide runs at effort "high"; flashcards moved from the fast model to the smart model.
  - Tested with a real anticoagulant lecture: all questions were tied to exact slide facts.
- **UI v2 (matches the "Nursely App Brief" artifact)**: Fredoka headings + Nunito body, cream page with pastel corner blobs, sidebar as a solid pastel band, page header band in a complementary pastel, 3px plum outlines with solid offset shadows (`card-cute`, `btn-pink`, `btn-soft`), colour-blocked guide sections (`pastel-*` classes), bubbly quiz options and flashcards.
- Next: test with real lectures from several courses (OB, Peds, Psych) and tune `src/lib/prompts.ts` from what comes out.

## Stack
- Next.js 15 (App Router) + React 19 + Tailwind 4, TypeScript.
- Lecture data lives in the browser (IndexedDB via Dexie): `src/lib/db.ts`. Accounts and the paid plan live on the server (Supabase + Stripe, see "Accounts & payments" below).
- AI: Anthropic Claude via `@anthropic-ai/sdk` (server-side only). Default model `claude-opus-5-5`, override with `NURSEY_MODEL`. Uses structured outputs (`betaZodOutputFormat`), prompt caching on the lecture text, and server-side refusal fallbacks (`server-side-fallback-2026-07-01`, `fallbacks: "default"`).
- `package.json` has an `overrides` pin for `magic-string@^0.30` because Node 22.11 can't `require()` the newer ESM-only version that Tailwind pulls in. Keep it unless Node is upgraded to 22.12+.

## Accounts & payments (Supabase + Stripe, Dec 2026)
- **Accounts**: Supabase Auth, email + password, email confirmation and password reset (`AuthCard.tsx`, `/auth/callback` route, `/reset-password`). The fake Google button and the "sigma" Pro backdoor were removed.
- **Database**: one table, `profiles` (`supabase/schema.sql`; paste it into Supabase → SQL Editor). It holds plan, billing cycle, Stripe customer/subscription ids, subscription status, renewal date and this month's AI usage. Students can only *read* their own row (RLS); only the server (service-role key) writes it.
- **Where "Pro" comes from**: `/api/me` reads the profile. `useStudentProfile()` (`plans.ts`) takes `plan`, `billingCycle`, `signedIn` and `email` from there, never from localStorage; `updateProfile` can't set plan. Name, school, theme and streaks stay per-device in localStorage.
- **Server-side limits** (`src/lib/account.ts`, `guardAI`): every AI route (`/api/extract|guide|fullguide|quiz|flashcards|chat`) needs a signed-in student and uses a monthly quota: new lectures (free 1 / Pro 35), tutor messages (5 / 300), other generations (30 / 1000). Counted atomically by the `use_quota` SQL function; a failed upload is refunded. Without Supabase keys (local dev) these checks are skipped.
- **Page guard**: `middleware.ts` refreshes the login cookie and sends signed-out visitors from /calendar, /library, /review, /cards, /upload, /account to /login. /lecture and /quiz stay open for the sample lecture. The webhook path skips `APP_PASSWORD`.
- **Stripe** (`src/lib/stripe.ts`, `src/app/api/stripe/*`):
  - Prices are found by lookup key (`nursely_pro_monthly` $14.99, `nursely_pro_yearly` $99), created by `node scripts/stripe-setup.mjs`, which also sets up the Customer Portal (cancel at period end, switch monthly/yearly, update card, invoices). Run it once per Stripe account and mode.
  - `checkout`: Stripe Checkout (subscription). Creates or reuses the Stripe customer, tagged with the Supabase user id.
  - `portal`: Stripe Customer Portal ("Manage billing or cancel" on /account and /pricing).
  - `webhook`: verifies the signature with `STRIPE_WEBHOOK_SECRET`, re-reads the subscription from Stripe and copies it onto the profile (`syncSubscription`). Handles checkout.session.completed, customer.subscription.created/updated/deleted/paused/resumed, invoice.paid, invoice.payment_failed. Status active/trialing/past_due = Pro (past_due shows a "fix your card" warning while Stripe retries); canceled/unpaid = Free.
  - `sync`: called by /account right after Checkout returns, so Pro shows at once even if the webhook is late.
- **Env vars**: see `.env.example` (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, optional NEXT_PUBLIC_SITE_URL).
- **Local webhook testing**: `stripe listen --forward-to localhost:3000/api/stripe/webhook`, and put the printed `whsec_…` into STRIPE_WEBHOOK_SECRET. Test card 4242 4242 4242 4242, any future date, any CVC.
- **Where this stands (Dec 10 2026), work on branch `stripe-accounts`, NOT pushed, NOT live:**
  - Done: all code above; `tsc`, `eslint` and `npm run build` pass. `scripts/stripe-setup.mjs` has already been run in the Stripe **sandbox**: product "Future RN Pro" with prices `nursely_pro_monthly` ($14.99) and `nursely_pro_yearly` ($99), plus the Customer Portal settings.
  - `.env.local`: `STRIPE_SECRET_KEY` (sk_test) is filled in. The three Supabase values and `STRIPE_WEBHOOK_SECRET` are still empty. The publishable key (pk_test) isn't needed, because Checkout is a redirect.
  - Next steps: (1) the user creates the Supabase project, runs `supabase/schema.sql`, sets Auth → URL Configuration (Site URL `http://localhost:3000`, redirect `http://localhost:3000/**`) and pastes URL, anon/publishable key and service-role/secret key into `.env.local` themselves (never ask for keys in chat). (2) The Stripe CLI is not installed: ask the user before installing it (e.g. `winget install Stripe.StripeCli`), then run `stripe listen --api-key <from .env.local> --forward-to localhost:3000/api/stripe/webhook` and write the whsec into `.env.local` without printing it. (3) Test on localhost: sign up, check the free quota, Upgrade → Checkout with 4242 4242 4242 4242 → Pro shows on /account, Manage billing → cancel → back to Free. (4) With the user's OK: push the branch, open a PR, then do the go-live steps below.
  - Separately, the "Ask about this question" tutor beside quiz questions is done on branch `quiz-question-tutor` (commit 3e36ddb, in the folder `../nursey-quiz-tutor`). It isn't merged or pushed. Its files don't overlap with this branch, and it uses `/api/chat`, so it shares the tutor quota. Still untested: a real 401/402/429 from the server, and the tightened "hints only, never the answer" rule.
- **Going live (not done yet)**: add the same env vars in Vercel (live keys), run `stripe-setup.mjs` with the live key, add a webhook endpoint in the Stripe dashboard for `https://<site>/api/stripe/webhook` with the events above, set Supabase → Authentication → URL Configuration (Site URL, plus redirect URL `https://<site>/auth/callback`), and set up a custom SMTP sender in Supabase (the built-in one only sends a few emails per hour).

## Class folders + dark mode (Dec 11 2026, branch `class-folders`, built on `stripe-accounts`, NOT committed/pushed)
- **Folders**: `db.folders` table (Dexie version 3) + `Lecture.folderId`. Helpers `createFolder`, `deleteFolder` (lectures stay, just unfiled), `moveLecture` in `db.ts`.
- **Library** (`library/page.tsx`): "📁 New folder" opens an inline name box; folder cards on top; loose lectures stay grouped by course with a "Move to folder…" picker. Lecture page header has a folder dropdown; upload page has a folder picker and reads `?folder=<id>`.
- **Folder page** (`app/folder/[id]/page.tsx`): rename/delete, add/remove lectures, and three tabs: *Class quiz* (uses `startExamReview` with the folder's lectures; attempts carry `folderId` so back links return to the folder), *Class study guide* (`writeFolderGuide` in `client.ts`: every lecture's notes joined under `# Lecture:` headings, trimmed evenly past 240k chars, streamed through `/api/fullguide` with `lectureTitles` → `classGuideInstructions` in `prompts.ts`; warns when lectures were added after it was written), *Flashcards* (`Flashcards lectureIds=…`; "+20 cards" spreads across the 4 lectures with the fewest cards).
- **Flashcards tab** (`/cards`): "Show cards from" picker (all / a folder / a lecture).
- The class quiz is not Pro-gated: free accounts can only have 1 lecture anyway. Exam Review stays Pro.
- **Dark mode**: "Match my device" (Settings) now works. `AppShell` toggles `html.dark` from `prefers-color-scheme` (live), `layout.tsx` sets it before first paint. `globals.css` has `html.dark` + `html.dark[data-theme=…]` blocks that flip each theme's brand scale and pastels; card/button shadows now use `--raise`, surfaces use `--surface`.
- Tested in the browser (light + dark, desktop + phone): folder create/add, class quiz (real AI), class guide (real AI), folder flashcards, live dark/light switching. `tsc`, `eslint`, `npm run build` pass.

## Calmer UI pass (Dec 11 2026, same branch)
- Student feedback: buttons/cards had "way too much depth". Thick 3px plum outlines + hard offset shadows are gone: cards/buttons use `--color-line` (soft outline that follows theme and dark mode) and `--soft-shadow`. Selected states use `border-brand-500`. Sidebar tints are lighter.
- Sidebar: collapse button is a real chevron icon; collapsed view stacks logo + button (it used to squash the button); the sidebar is a render function instead of a component defined inside render (that caused the flicker); collapsed state is remembered.
- Today page: "Pick up where you left off" is a list of rows (Resume / Open / Review) instead of 4 buttons; the exam card has one main button + text links, the fake 35% progress bar is gone, and exams can be removed. The tips card shows once.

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
