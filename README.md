# Nursey

Upload a nursing lecture (slides, Word doc, notes, or photos/screenshots) and get:

- **Study guide**: overview, key points, nursing concepts, medications (action, adverse effects, nursing considerations, teaching), labs and values, core definitions, priorities and safety red flags, NCLEX-style focus, memory tips. A **Listen** button reads it aloud and highlights each paragraph.
- **Quizzes**: NCLEX-style multiple choice and select-all-that-apply, written only from her lecture. Every answer choice gets its own rationale with a clickable slide citation, plus the nursing concept, a test-taking tip, the NCLEX Client Needs category and the clinical-judgment step. Choose 10/15/20/25 questions, the SATA count, topics, or type a focus.
- **No repeats**: unanswered questions come first, then missed ones. New questions are written as needed, avoiding ones that already exist. A question flagged as bad never shows up again.
- **Review missed**, **Quiz my gaps** (weak topics), **Topic map** (Solid / Getting there / Needs work per topic), and **Exam review** (one mixed quiz across up to any number of lectures).
- **Flashcards** with spaced repetition (Again / Hard / Good / Easy), per lecture or across all lectures.
- **Ask my notes**: a tutor chat that only answers from the lecture and cites slides.
- **Photos**: take a photo or add screenshots on upload, or add them to an existing lecture later (whiteboard, handouts, handwritten notes). They're read and added to the lecture.
- **My notes** for each lecture, and a **Sources** tab with the original files and the text Nursey read from them.

Everything she makes is saved in the browser on the device she uses (no account needed).

## Run it

1. Install [Node.js](https://nodejs.org) 20 or newer.
2. Get an Anthropic API key at https://console.anthropic.com (add a few dollars of credit).
3. Copy `.env.example` to `.env.local` and paste the key after `ANTHROPIC_API_KEY=`.
4. In this folder:

```
npm install
npm run dev
```

5. Open http://localhost:3000

## Put it online (so she can use it on her phone)

Deploy to [Vercel](https://vercel.com) (free): import this folder as a project, and add `ANTHROPIC_API_KEY` and `APP_PASSWORD` under Settings → Environment Variables. On her iPhone, open the site in Safari → Share → **Add to Home Screen** and it opens like an app.

Limits on the free Vercel plan: uploads over ~4 MB are rejected by Vercel, and each AI step must finish within 5 minutes. Big slide decks work fine when running locally. Data is stored per device, so her laptop and phone each have their own library.

## Cost

Each lecture is read once, then the guide, quizzes, flashcards and chat reuse it from Anthropic's prompt cache. With the default model (Claude Opus 5.5) expect roughly $0.15–$0.60 to process a typical lecture and a few cents to tens of cents per new quiz. Set `NURSEY_MODEL=claude-sonnet-5-5` in `.env.local` to roughly halve that.

## How it's built

- Next.js + React + Tailwind. Data in IndexedDB (Dexie).
- `src/lib/prompts.ts` is the core: the nursing item-writing rules every question follows (see `RESEARCH.md`).
- `src/lib/convert.ts` reads PDFs and images directly with Claude (which also reads text inside figures and photos), and unpacks PowerPoint (slide text, speaker notes, embedded images) and Word files.
- `src/app/api/*`: extract → guide → quiz / flashcards / chat. Structured outputs keep every question in the exact format the app expects.
