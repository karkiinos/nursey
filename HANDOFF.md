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

## Where things stand (December 24, 2026)
- `main` is live on www.nursely.me. PR #9 (paywall) and PR #10 (Lecture Story, exam mode and more) are both merged and deployed. Details are in the last two sections of this file.
- Still to do: make one real card purchase (never tested), and read Lecture Stories made from a few real lectures (the feature was only tested with a stand-in for the Claude API).
- Left out on purpose: memes and reaction pictures. Not built: video or audio upload (needs a paid transcription service), importing Anki decks.

## Stack
- Next.js 15 (App Router) + React 19 + Tailwind 4, TypeScript.
- Lecture data lives in the browser (IndexedDB via Dexie): `src/lib/db.ts`. Accounts and the paid plan live on the server (Firebase + Stripe, see "Accounts & payments" below).
- AI: Anthropic Claude via `@anthropic-ai/sdk` (server-side only). Default model `claude-haiku-5-5` for every step, override with `NURSELY_MODEL` or `NURSELY_MODEL_<STEP>` (see `.env.example`). Uses structured outputs (`betaZodOutputFormat`), prompt caching on the lecture text, and server-side refusal fallbacks on Sonnet/Opus (`server-side-fallback-2026-07-01`, `fallbacks: "default"`).
- `package.json` has an `overrides` pin for `magic-string@^0.30` because Node 22.11 can't `require()` the newer ESM-only version that Tailwind pulls in. Keep it unless Node is upgraded to 22.12+.

## Accounts & payments (Firebase + Stripe; moved off Supabase on Dec 14 2026, branch `firebase-accounts`)
- **Why Firebase**: the user chose Firebase over Supabase. Supabase was never connected (keys were empty), so there was no data to copy: only code changed. Lectures still live in the browser (IndexedDB); the user chose "accounts only" for now.
- **Login** (`AuthCard.tsx`, `src/lib/firebase/client.ts`): Firebase Auth, email + password and "Continue with Google" (popup). Sign-up sends a confirmation email; an unconfirmed email can't log in (a fresh link is sent if they try). "Forgot password" uses Firebase's own reset page, which returns to /login. The old `/auth/callback` and `/reset-password` pages are gone.
- **Login cookie**: after Firebase says yes, the browser posts its ID token to `/api/auth/session`, which checks it (must be from the last 5 minutes, email confirmed) and sets an httpOnly `__session` cookie (14 days). The server only trusts that cookie (`currentUser()` in `account.ts`, checks revocation too). Logging out deletes it (`DELETE /api/auth/session`).
- **Database** (Firestore): `users/{uid}` = email, plan, billingCycle, stripeCustomerId, stripeSubscriptionId, subscriptionStatus, currentPeriodEnd, cancelAtPeriodEnd, usage {period, lectures, tutorMessages, generations}, createdAt, updatedAt. `stripeCustomers/{customerId}` = { uid }, so webhooks always find the student. Rules in `firebase/firestore.rules`: a student can read only their own `users` doc, nobody writes from the browser; the server uses the Admin SDK.
- **Fixes made while moving**: quotas are spent and refunded in Firestore transactions (no double-spend from two tabs; refunds never cross into a new month); the Stripe customer is made with an idempotency key (two quick clicks on Upgrade no longer make two customers); the account row is made on first use (no database trigger needed, works on the free Spark plan).
- **Where "Pro" comes from**: `/api/me` reads the account. `useStudentProfile()` (`plans.ts`) takes `plan`, `billingCycle`, `signedIn` and `email` from there, never from localStorage; `updateProfile` can't set plan. Name, school, theme and streaks stay per-device in localStorage.
- **Server-side limits** (`src/lib/account.ts`, `guardAI`): every AI route (`/api/extract|guide|fullguide|quiz|flashcards|chat`) needs a signed-in student and uses a monthly quota: new lectures (free 1 / Pro 35), tutor messages (0 / 300; the tutor is Pro only since December 24), other generations (30 / 1000). A failed upload is refunded. Without Firebase keys (local dev) these checks are skipped.
- **Page guard**: `middleware.ts` sends visitors without the `__session` cookie from /calendar, /library, /review, /cards, /upload, /account, /folder to /login (it only checks the cookie is there; the server routes check it properly). /lecture and /quiz stay open (they only show what's saved in that browser). The webhook path skips `APP_PASSWORD`.
- **Node 22.11 quirk**: `next.config.ts` bundles `firebase-admin`, `jwks-rsa` and `jose` (`transpilePackages`), because jose 6 can't be `require()`d on Node 22.11. Can go once Node is 22.12+.
- **Stripe** (`src/lib/stripe.ts`, `src/app/api/stripe/*`):
  - Prices are found by lookup key (`nursely_pro_monthly` $14.99, `nursely_pro_yearly` $99), created by `node scripts/stripe-setup.mjs`, which also sets up the Customer Portal (cancel at period end, switch monthly/yearly, update card, invoices). Run it once per Stripe account and mode.
  - `checkout`: Stripe Checkout (subscription). Creates or reuses the Stripe customer, tagged with the Firebase uid.
  - `portal`: Stripe Customer Portal ("Manage billing or cancel" on /account and /pricing).
  - `webhook`: verifies the signature with `STRIPE_WEBHOOK_SECRET`, re-reads the subscription from Stripe and copies it onto the profile (`syncSubscription`). Handles checkout.session.completed, customer.subscription.created/updated/deleted/paused/resumed, invoice.paid, invoice.payment_failed. Status active/trialing/past_due = Pro (past_due shows a "fix your card" warning while Stripe retries); canceled/unpaid = Free.
  - `sync`: called by /account right after Checkout returns, so Pro shows at once even if the webhook is late.
- **Env vars**: see `.env.example` (NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, NEXT_PUBLIC_FIREBASE_PROJECT_ID, NEXT_PUBLIC_FIREBASE_APP_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, optional NEXT_PUBLIC_SITE_URL).
- **Local webhook testing**: `stripe listen --forward-to localhost:3000/api/stripe/webhook`, and put the printed `whsec_…` into STRIPE_WEBHOOK_SECRET. Test card 4242 4242 4242 4242, any future date, any CVC.
- **Where this stands (Dec 10 2026), work on branch `stripe-accounts`, NOT pushed, NOT live:**
  - Done: all code above; `tsc`, `eslint` and `npm run build` pass. `scripts/stripe-setup.mjs` has already been run in the Stripe **sandbox**: product "Future RN Pro" with prices `nursely_pro_monthly` ($14.99) and `nursely_pro_yearly` ($99), plus the Customer Portal settings.
  - `.env.local`: `STRIPE_SECRET_KEY` (sk_test) is filled in. The six Firebase values and `STRIPE_WEBHOOK_SECRET` are still empty. The publishable key (pk_test) isn't needed, because Checkout is a redirect.
  - **Update Dec 14 2026: set up and tested end to end on localhost.** Firebase project `nursely-17405` (Spark plan); all six Firebase values and `STRIPE_WEBHOOK_SECRET` (from `stripe listen`) are in `.env.local`. Firestore rules deployed (via the Admin SDK's security-rules API). Stripe CLI 1.56 installed with winget. Tested: sign-up → email confirmation required → log in → Free; Checkout with 4242 → webhooks 200 → Pro yearly; portal cancel → cancel-at-period-end saved; subscription ended → back to Free. Test accounts and the test Stripe customer were deleted afterwards. Not tested: "Continue with Google" (needs a real Google account). Google sign-in support email is the owner's Gmail for now; swap later if wanted. Scripts using firebase-admin outside Next need `node --experimental-require-module` on Node 22.11.
  - Old setup notes: (1) the user creates a Firebase project, adds a Web app, turns on Authentication → Email/Password and Google, creates a Firestore database, generates a service-account key, and pastes the six values into `.env.local` themselves (never ask for keys in chat). Then deploy the rules (`npx firebase-tools deploy --only firestore:rules --project <id>`, or the Firebase MCP). (2) The Stripe CLI is not installed: ask the user before installing it (e.g. `winget install Stripe.StripeCli`), then run `stripe listen --api-key <from .env.local> --forward-to localhost:3000/api/stripe/webhook` and write the whsec into `.env.local` without printing it. (3) Test on localhost: sign up → confirm email → log in, Google login, check the free quota, Upgrade → Checkout with 4242 4242 4242 4242 → Pro shows on /account, Manage billing → cancel → back to Free. (4) With the user's OK: push the branches, open a PR, then do the go-live steps below.
  - Separately, the "Ask about this question" tutor beside quiz questions is done on branch `quiz-question-tutor` (commit 3e36ddb, in the folder `../nursey-quiz-tutor`). It isn't merged or pushed. Its files don't overlap with this branch, and it uses `/api/chat`, so it shares the tutor quota. Still untested: a real 401/402/429 from the server, and the tightened "hints only, never the answer" rule.
- **Going live (not done yet)**: add the same env vars in Vercel (live keys), run `stripe-setup.mjs` with the live key, add a webhook endpoint in the Stripe dashboard for `https://<site>/api/stripe/webhook` with the events above, and add the site's domain in Firebase → Authentication → Settings → Authorized domains (Google login and email links fail on unlisted domains).

## Pricing and the AI cost cap (Dec 14 2026)
- **Prices:** Pro $12.99/mo or $99/yr (`PRICING` in `src/lib/plans.ts`, `scripts/stripe-setup.mjs`). The script now makes a new Stripe price and moves the lookup key when an amount changes; existing subscribers keep their old price.
- **Hard monthly AI cap per student:** every Claude call goes through `meter()` in `src/lib/ai.ts`, which turns Claude's token counts into dollars (`src/lib/aiCost.ts`) and adds them to `users/{uid}.usage.costMicros`. `guardAI` refuses once a student reaches `COST_CAP_MICROS` (`src/lib/account.ts`): **Pro $3.50 per calendar month (UTC), Free $0.15 once for the life of the account** (`usageNow`: Free never resets). The rate limit (40 AI requests per 15 min) is counted per student in `users/{uid}.burst`, not per IP. Count limits remain: Free 1 lecture / 5 tutor / 30 generations; Pro counts are only a runaway backstop. `/api/me` returns `usage.allowancePercent` (no dollar amounts); the account page shows it for Pro.
- **Measured on Haiku 5.5 (sample Cardiac Pharm lecture, ~4K chars):** study guide 0.78¢, 20-question quiz 4.4¢ (2.8¢ writing + 1.6¢ checker), 25 flashcards 0.31¢. A full upload pack is about 6–7¢ with file reading; real lectures are longer but input is cheap, output is most of the cost.
- **Worst case per Pro student:** $12.99 − Stripe ~68¢ − $3.50 = $8.81/mo kept; yearly $99 ≈ $8.25/mo − ~26¢ − $3.50 ≈ $4.49/mo kept.
- If Anthropic changes prices, update the table in `src/lib/aiCost.ts`.
- **No sample lecture (removed Dec 14 2026, owner's call):** new students start empty. `src/lib/demo.ts` and every canned "preview" fallback are gone, so any AI failure shows an error, never fake content. Dexie v4 deletes the old sample from browsers. Colours are picked only in Settings.
- **Study guide opens early:** the lecture page opens once `lecture.guide` exists (status is still `processing`) and `FinishingBanner` tracks the quiz and flashcards. `workOn()` in `client.ts` uses a browser lock so a lecture is never processed twice. Loading messages live in `Progress.tsx`.
- **Owner testing code:** Settings -> "Have a code?" turns on `users/{uid}.unlimited` (Pro features, no caps). The code is the `ACCESS_CODE` env var in Vercel; this repo is public, so never write it here. Max 3 accounts at once (`config/accessCode`), 10 wrong tries per account.
- **Questions arrive early (Dec 16 2026):** after the slides are read, the study guide and the first 10 questions are written at the same time (`processLecture`). `generateQuestions` works in batches (3 first, then the rest), each on its own slides (`onlySources`) so parallel batches do not repeat each other. Quizzes open with the first batch: while `attempt.build` exists, `questionIds` is still filling up (`fillQuiz` in `study.ts`). `lecture.firstQuiz === "writing"` marks an unfinished first set; `alignTopics` files early questions under the guide's topics.
- **Notes, highlights, own cards (Dec 16 2026):** `StudyNotes.tsx`. Select text in the guide, Learn, tutor, flashcards or quiz to highlight it (`lecture.highlights`) or make a card (`card.mine`); cards can have a `note`. `studentNotes()` sends these to `/api/quiz` as a hint, and "Quiz me on my notes" makes a quiz only from them. The lecture stays the source of truth. All of it is saved in the browser only.
- **Login is Google-only (Dec 15 2026):** the owner removed email + password because Firebase's confirmation emails (sent from firebaseapp.com) were not arriving. `AuthCard.tsx` shows only "Continue with Google", plus an "open in your browser" note inside TikTok/Instagram, where Google blocks logins. The server still accepts confirmed password accounts. To bring email sign-up back, first send Firebase's emails from nursely.me. This replaces the email login described above.
- **Google login shows nursely.me:** Vercel has `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=www.nursely.me`, and `next.config.ts` proxies `/__/auth/*` to Firebase. The Google OAuth client allows `https://www.nursely.me/__/auth/handler`. The old firebaseapp.com redirect was removed from that client, so "Continue with Google" does not work on localhost until it is added back.
- **Live on www.nursely.me (Dec 14 2026):** Vercel production has the 6 Firebase values, `NEXT_PUBLIC_SITE_URL=https://www.nursely.me` and `ANTHROPIC_API_KEY`. nursely.me and www.nursely.me are Firebase authorized domains. Tested live: login session, AI refused when signed out, AI call metered into Firestore. **Live Stripe is on** (account nurselyREAL, Canada): restricted live key, $12.99/mo and $99/yr USD prices, Customer Portal and the webhook `https://www.nursely.me/api/stripe/webhook`; both secrets are in Vercel production. Tested live without a charge: both checkout pages open, the portal opens, and a $0 trial subscription switched a test account to Pro and back to Free by webhook. Not tested: a real card payment. **`.env.local` now holds the LIVE Stripe key**, so localhost checkout is real too; put a sandbox key back before testing payments locally. Terms and Privacy were rewritten Dec 14 2026: no refunds (owner's decision) and no contact email yet. The owner will supply a separate one; never publish their personal email.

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
- Quiz share links (could use Firestore now).
- Syllabus/exam calendar ("Today" page).
- "Learn" mode: teach one topic at a time with checks, then questions.
- Sync between phone and laptop (data is per device today).

## Big uploads (Dec 14 2026)
- Vercel rejects requests over 4.5 MB, so anything bigger used to fail on the live site. `src/lib/uploadParts.ts` now splits uploads in the browser into parts of about 2.2 MB: PDFs by page (pdf-lib), PowerPoints by slide with pictures shrunk and videos dropped, Word files without their pictures. PDFs that can't be split are sent as page pictures (pdf.js). Max file size is 100 MB.
- `client.ts` `readFiles` reads 4 parts at a time and keeps finished parts in `lecture.readParts`, so "Try again" only redoes the missing ones. Page and slide numbers stay right across parts (`start`).
- Part 1 counts as the lecture; later parts count as generations. Limits raised for this: free generations 100, burst 80 per 15 min. The dollar caps are unchanged.
- Unsupported, empty and damaged files are caught before upload, or refunded, so they never use up the free lecture.
- `/api/extract` skips the middleware (it checks the login itself), because large bodies sometimes crashed there.
- Tested with an 11 MB PDF, a PDF whose pages share pictures, and a 39 MB PowerPoint: every page, slide and speaker note came through in order.

## Switching the app to Gemini's API (optional)
Only `src/lib/ai.ts` and `src/app/api/chat/route.ts` call Claude. To use Google's Gemini API instead, replace those with the Google Gen AI SDK (`@google/genai`), keep the same function signatures (`generateText`, `generateJSON`), convert the zod schemas to JSON schema for Gemini's `responseSchema`, and map content blocks in `convert.ts` (PDF/image base64 → inline data parts). Prompts can stay as they are.

## Code review fixes (Dec 15 2026, branch `review-fixes`)
- **AI spending cap now holds:** `guardAI` (`account.ts`) also limits AI requests running at once per student (`MAX_IN_FLIGHT`: Free 4, Pro 8; tracked in `users/{uid}.inflight`, released with `after()`, stale entries expire after 6 min). Before, dozens of parallel requests all passed the dollar check before any was charged. The browser waits and retries on `429 code: "busy"` (`api()` in `client.ts`).
- **Cancelled streams are charged:** `meter()` (`ai.ts`) records input + an estimate of streamed output when a stream is aborted or fails (it used to record nothing).
- **Routes check the body before charging** quota, and every list item in a prompt is length-capped (quiz `avoidStems`/`topics`, flashcards `avoid`). Chat drops leading assistant turns (the lecture rides on the first student turn) and needs a student turn last.
- **Big uploads:** part 1 counts as the lecture and returns an `uploadId` (`users/{uid}.uploads`); later parts must send it. Claiming `part: 1` no longer skips the lecture quota. Photo add-ons (`photoStart`) accept images only. The browser sends part 1 first, reads 3 parts at a time, stops reading once the notes pass 250k chars (keeps what fits, with a note), and fingerprints the split so a retry never mixes up parts.
- **Fails closed:** in production, AI routes refuse (503) when the Firebase env vars are missing. Set `NURSELY_OPEN_AI=1` only for deliberate keyless testing. Vercel Preview deployments need the Firebase vars too.
- **New:** `DELETE /api/account` (cancels Stripe subscriptions, deletes the user row, Stripe index, feedback and Firebase login) + "Delete my account" on /account; logout asks whether to remove this device's lectures (`deviceData.ts`); light CSP header; postcss pinned to a patched version via `overrides`.
- **Browser fixes:** full guide / class guide / quiz builds run in one tab only (`onlyOneTab`, Web Locks); a failed rewrite restores the old guide; unreadable photos (HEIC in desktop Chrome) and SVGs are refused before upload; photos are shrunk one at a time with a white background; deleting a lecture unlinks it from exams; SM-2 intervals always grow; Dexie v5 resets lectures that still hold the old canned "preview" content; login `?next=` can't leave the site; shared quiz links are validated; Google login uses a redirect in home-screen apps; plus smaller UI fixes (notes autosave on leave, quiz resume, tutor history per attempt, Listen in sentence chunks, Back-from-Stripe buttons, footer year).
- **Stream crash fixed:** closing the tab mid-answer made `/api/chat` and `/api/fullguide` throw an unhandled "Controller is already closed" error. Both now use `streamResponse()` in `ai.ts`.
- **How it was tested:** the production build against the Firebase emulators and a fake Claude, in real Chrome: the concurrency cap (20 at once), cancelled streams, upload ids and refunds, the Dexie v5 update on a copy of the live schema, small and 8 MB uploads, the full guide in two tabs, login redirects, logout with removal, and Delete account.
- **Still not tested:** Delete account with a real Stripe subscription, Google login from an iPhone home-screen app, and Listen on a phone.

## Daily chest, coins, sounds and new home page (December 21, 2026, branch `feat/daily-chest-and-landing`)

- **Daily chest** replaces the crate. `ChestDialog.tsx` (drop, tap, prize wheel, reveal) and `chestScene.ts` (Three.js chest, no model file).
  `DailyChest.tsx` pops it up once a day on Today and Library only, never over studying, and after the "Where did you hear" question.
- Odds, prices, refunds and the 7-day golden chest are all in `src/lib/bear.ts` (`CHESTS`, `RARITIES`, `WEEK`). The first chest is always the
  dandelion. Duplicates turn into coins. The server rolls the prize and keeps the coins (`POST /api/bear`). Coins can't be bought with money.
  If that ever changes, paid random prizes are regulated in some countries: check first.
- `scripts/build-extras.mjs` (plain Node) makes the wings, dandelion, paper hat and twig. The rest is still from Blender.
- **Anatomy practice:** Free gets `FREE_VISUAL_MINUTES` (10) a day in `plans.ts`; Pro is unlimited. Only typing/finding counts, not exploring, and the
  clock stops when she's away. Counted in the browser and saved about once a minute by `/api/visual-time`, so it's a nudge, not a hard lock.
- **Show the word** (`src/lib/showWord.ts`): a switch on the typing screen that keeps the name in view. Those rounds are practice and save no score.
- **Testing code:** capitals no longer matter, and the box says so when `ACCESS_CODE` is missing in Vercel.
- **Sounds:** `src/lib/sound.ts` makes them all in the browser, no audio files. One on/off switch (`nursely_sound`).
- **Instagram/TikTok:** `InAppGate.tsx` asks visitors to open their real browser, because Google blocks its login there. `src/lib/inApp.ts` has the
  detection and the links. The iPhone link (`x-safari-https`) isn't documented by Apple, so written steps show if it does nothing.
- **Home page:** `StudyPreview.tsx` is a working sample (highlight a line, get a flashcard). "Play the anatomy game" opens the real test with
  `DEMO` from `anatomy.ts`: no account, no timer. The BodyParts3D credit in the footer must stay.

## My bear (December 16, 2026)

- New mascot and 40 wearable items, modelled by `scripts/build-bear.py` (headless Blender 5.x). To change or add one:
  edit that script and `ITEMS` in `src/lib/bear.ts`, then run
  `blender --background --factory-startup --python scripts/build-bear.py -- --export --renders DIR` and
  `python scripts/pack-bear-art.py DIR`. Item ids must match in both files.
- `/closet` ("My bear") dresses it. Everything is saved in `users/{uid}.bear`. `lastCrate` is the day of the last chest.
- Closet slots include `top` (jackets) and `sticker`. In the models, parts named `OnHead`, `OnArmL` and `OnArmR` move with the
  head and arms (`pin` in `bearScene.ts`). Neck, sticker and back items are pushed out a little when a jacket is worn.
- Accounts using the owner's testing code (`users/{uid}.unlimited`) can wear every item. Nothing is saved as owned, so it
  goes away when the code is turned off (`closet()` in `src/app/api/bear/route.ts`). Never write the code in this repo.
- `StudyBear plain` is the standard bear for public pages; everywhere else it shows the student's own.

## Visual study (December 18, 2026, branch `bear-closet`)

- `/visual`: a 3D skeleton to turn, tap and search, with bones, muscles and connective tissue (143 parts).
  `/visual/[id]`: 19 lessons with Learn it (type the name with hints, then from memory), Test: type it and Test: find it.
- Tests open full screen in `src/components/AnatomyStage.tsx` (model in the middle, neighbours at the sides, on-screen keyboard,
  "Now from memory" pause, results). `deck()` in `anatomyScene.ts` draws the sliding models. `?go=learn|type|find` opens one directly.
- `MIXES` in `src/lib/anatomy.ts` are the 10-part mixed tests in the "Test yourself" banner. `public/anatomy/test.webp` is its skull,
  rendered by `scripts/render-anatomy-art.py`.
- Text and answers: `src/lib/anatomyParts.ts`. Lessons: `SETS` in `src/lib/anatomy.ts`. 3D engine: `src/components/anatomyScene.ts`.
- No AI calls, no cost per use, not Pro-gated. Needs login like the other study pages.
- Scores and review dates are per device (`nursely_visual_v1` in localStorage, `src/lib/visual.ts`), not synced to the account.
- Models: BodyParts3D, CC BY 4.0. **The credit line at the bottom of `/visual` must stay.** Z-Anatomy was rejected: its licence
  would mean opening our source code or paying.
- Made by hand in `scripts/build-anatomy.py`, so shapes are approximate: patellar ligament, MCL, LCL, ACL, PCL, meniscus,
  pubic symphysis, rectus abdominis, latissimus dorsi, masseter, temporalis.
- To rebuild: download `isa_BP3D_4.0_obj_99.zip` and `isa_element_parts.txt` from BodyParts3D, then run
  `scripts/build-anatomy.py` (writes `public/anatomy/*.glb`). `scripts/render-anatomy-art.py` (Blender) renders the lesson pictures.
- The anatomy facts were written by Claude and have not been checked by a nursing instructor.

## Notes, highlights and the Library menu item (December 18, 2026)

- `/notes` ("My notes") lists every lecture's notes and highlights. Same data as the lecture's My notes tab.
- Tapping or selecting a highlight offers "Remove highlight" with Undo (`Highlightable` in `StudyNotes.tsx`).
- `src/lib/kept.ts` remembers, until the browser tab closes, what Library had open (lecture, folder or quiz), its tab, the
  Learn step and the scroll position. The Library menu item goes back there; tapping it again shows the list.

## Site icon and analytics (December 18, 2026, branch `bear-closet`)

- The browser icon is the Nursely heart: `icon.svg`, `favicon.ico` and `apple-icon.png` in `src/app`. They replaced the stock Vercel triangle.
- Vercel Web Analytics (`src/components/SiteAnalytics.tsx`): page views only, no cookies. It drops everything after `?` and `#`
  (share links hold the whole quiz there) and hides lecture, quiz and folder ids. Keep that filter.
- It records nothing until Web Analytics is turned on for the project in the Vercel dashboard and the site is deployed.

## Paywall (December 24, 2026, PR #9)
- **Free keeps:** one lecture ever (study guide, up to 20 questions, first 25 flashcards, its notes), 10 minutes of anatomy a day, 3 shared quizzes, the dosage page. PR #10 added one Lecture Story.
- **Pro only:** tutor, Learn Mode, topic map, topic/focus/notes quizzes, extra AI decks, photos added later, Listen, Exam Review, Today/calendar, class folder tools, the all-flashcards and all-notes pages, the bear and daily chest.
- `guardAI`'s `proOnly` flag enforces the main AI locks and the bear routes on the server. The 20-question cap, anatomy time, Listen and page locks are only enforced in the browser; the cost cap still limits Free AI use.
- Students who were already Free lost the Pro tools. Nothing was deleted, and students who cancel can still open their saved lectures.

## Lecture Story, exam mode, slide pictures, Anki, transcripts (December 24, 2026, branch `feat/lecture-story-exam-mode`)
Ideas taken from a competitor's ad. The user does **not** want memes, reaction pictures or meme-style wording anywhere.
- **Slide pictures** (`src/lib/slides.ts`, `SlidePicture` in `Source.tsx`): drawn on the device from the saved file, no AI. PDF pages are drawn whole with pdf.js. Browsers can't draw a PowerPoint slide, so there the slide's biggest picture is shown, or nothing. With two PDFs in one lecture "Page 4" is ambiguous, so nothing is shown rather than a wrong page. Used in quiz answers, results, flashcards, the story, the source popup and Anki decks. Library thumbnails are made once and kept in the `covers` table (Dexie version 6).
- **Lecture Story** (tab `story`, `StoryView.tsx`, `storyInstructions` in `prompts.ts`): `/api/fullguide` with `style: "story"`. `writeLong` in `client.ts` now writes both the full guide and the story. Slides are `[[Slide 4]]` lines; numbers that aren't in the notes are dropped. Comparisons start with 💡 and are the only thing not taken from the lecture. Free students can write one; "Write a new story" and Listen are Pro.
- **Exam mode** (`ExamPlayer.tsx`, `ExamChoice.tsx`, `QuestionGrid.tsx`, `attempt.exam`): `attempt.correct` stays empty until `finishExam`, because topic mastery and missed questions are counted from it. The exam opens only when every question is written. The clock runs from `exam.startedAt`, also while the site is closed.
- **Anki** (`src/lib/anki.ts`): real `.apkg` made in the browser with sql.js. `public/sql-wasm-1.17.0.wasm` must match the installed sql.js version: copy it again (and rename it) when updating. Never change `MODEL_ID`. Checked with Anki's own Python library: imports cleanly, and a second import adds no doubles.
- **Transcripts** (`src/lib/transcript.ts`): pasted text or .txt/.vtt/.srt, cleaned and added to the notes as `## [Transcript N]`, citable like slides. Audio and video files can't be uploaded: that needs a paid transcription service.
- **High yield badge** (`src/lib/highYield.ts`): a question that matches one of the study guide's key points (same slide, same words). No AI.
- **Explain this card** (`CardExplain.tsx`): uses the tutor quota, saved on the card.
- Tested in the browser with a stand-in for the Claude API, so the story's real wording still needs a read with a few real lectures.
