# How Nursey asks questions (research notes)

This is what the question writer in `src/lib/prompts.ts` is built on.

## 1. What Sturse does (from its public site)

- Upload a lecture (PDF, PowerPoint, Word, photos; up to 50 MB). A "vision pass" reads text inside images and diagrams.
- Two question formats only: **multiple choice** and **select-all-that-apply (SATA)**, NCLEX-style, built strictly from the upload. No Next-Gen case studies, drag-and-drop or hotspots.
- Quiz setup: 10/15/20/25 questions, choose the SATA count, choose topics or type a focus.
- Stems include "which first / most important", prioritization ("which client should the nurse see first?"), delegation, and "requires follow-up".
- **Every option gets its own rationale** citing the document, plus the nursing concept and a test-taking tip. One tap opens the source slide.
- 100 fresh questions per lecture before repeats; unanswered first; flagged questions are removed; retake and replay-missed.
- Study guide sections: Overview, Key Points, Nursing Concepts, Core Definitions, NCLEX-Style Focus.
- Flashcards with Anki-style scheduling, an "Ask my notes" tutor, a topic map of weak areas, "quiz my gaps", exam review across up to 10 lectures, read-aloud, share links.
- Uses Anthropic (Claude) and Google (Gemini) models; React + Supabase + Stripe on Vercel.

Nursey covers all of that except share links, the syllabus calendar and the "Learn" lesson mode. It adds a photo/camera flow, medications and labs tables in the guide, a "My notes" tab, and tags each question with the NCLEX Client Needs category and the clinical-judgment step.

## 2. The NCLEX blueprint (NCSBN 2026 RN test plan)

Every question is tagged with one of the eight **Client Needs** categories the NCLEX uses:

1. Management of Care
2. Safety and Infection Control
3. Health Promotion and Maintenance
4. Psychosocial Integrity
5. Basic Care and Comfort
6. Pharmacological and Parenteral Therapies
7. Reduction of Risk Potential
8. Physiological Adaptation

Integrated processes woven through questions: nursing process (clinical judgment), caring, communication and documentation, teaching/learning, culture and spirituality.

## 3. NCSBN Clinical Judgment Measurement Model (basis of the Next Generation NCLEX)

Every question is tagged with the step it tests: **recognize cues → analyze cues → prioritize hypotheses → generate solutions → take action → evaluate outcomes.** This is why good questions ask "which finding requires follow-up" (recognize cues) or "which statement shows the teaching worked" (evaluate outcomes) instead of "define X".

## 4. How nursing faculty write items

- Write at the **application/analysis** level, not recall. Ground items in a realistic client scenario.
- One best answer (or, for SATA, each option judged on its own).
- Options **parallel** in length, grammar and format so the answer doesn't stand out.
- **Plausible distractors** built from common reasoning errors: right action in the wrong order, true but irrelevant, expected finding, out of scope, correct for a different condition.
- Avoid "teaching in the stem", negatives (NOT/EXCEPT), "all of the above".
- Write a rationale for every option.

Standard stems used: "requires follow-up", "first/priority action", "which client first", "indicates understanding / need for further teaching", "can be delegated to AP / assigned to LPN", "anticipate which prescription", "indicates treatment is effective", "most therapeutic response", SATA on findings, interventions, and discharge teaching.

## 5. Prioritization rules the rationales use

- ABCs first, then Maslow (physiological before safety before psychosocial).
- Acute/unstable/unexpected over chronic/stable/expected; actual over potential problems.
- Assess before acting, unless the client is in danger.
- Delegation: RN keeps assessment, teaching, evaluation, care planning and unstable clients. LPN/LVN takes stable, predictable clients. Assistive personnel take routine tasks on stable clients (vitals, ADLs, ambulation, I&O). Five rights of delegation.
- Therapeutic communication: open-ended, reflective, feelings-focused; no "why" questions, false reassurance or advice.

## Sources

- NCSBN, 2026 NCLEX-RN Test Plan: https://www.ncsbn.org/publications/2026-nclex-rn-test-plan
- NCSBN, Next Generation NCLEX / clinical judgment model: https://www.nclex.com/next-generation-nclex
- NCSBN, REx-PN item writing guide: https://www.ncsbn.org/public-files/REx-PN-Item-Writing.pdf
- Kaplan, NCLEX item-writing guide for educators: https://www.kaptest.com/blogs/nursing-educators/post/nclex-item-writing-guide
- Kaplan, NCLEX priority question strategies: https://www.kaptest.com/study/nclex/nclex-question-strategies-priority-questions/
- SimpleNursing, how to write NCLEX questions: https://simplenursing.com/how-to-write-nclex-questions/
- Sturse public pages: https://sturse.com, /faq, /pricing, /privacy, /lecture-slides-to-practice-questions
