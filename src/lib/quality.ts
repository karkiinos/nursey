import type { GenQuestion, QuestionDraft, Review } from "./schemas";

/**
 * Apply the checker's verdicts: keep "pass", swap in the repaired version for
 * "fix", remove "drop". A question the checker skipped is kept as written.
 */
export function applyReviews<T>(questions: T[], reviews: Review[]): { kept: T[]; passed: number; fixed: number; dropped: number } {
  const byIndex = new Map(reviews.map((r) => [r.index, r]));
  const kept: T[] = [];
  let passed = 0;
  let fixed = 0;
  let dropped = 0;
  questions.forEach((q, i) => {
    const r = byIndex.get(i);
    if (!r || r.verdict === "pass") {
      passed++;
      kept.push(q);
    } else if (r.verdict === "fix" && r.fixed) {
      fixed++;
      kept.push(r.fixed as T);
    } else {
      dropped++;
    }
  });
  return { kept, passed, fixed, dropped };
}

const BANNED_OPTION_RE = /\b(all of the above|none of the above|both [a-d] and [a-d])\b/i;
const ABSOLUTE_RE = /\b(always|never|only|all|none|every|completely)\b/i;
const PURE_RECALL_RE = /^(what is|define|list the|which of the following is the definition|what class of drug is)\b/i;
const CITATION_RE = /\b(Slide|Page|Photo|Transcript)s?\s+\d+/i;

// Boilerplate answer choices that make a quiz feel generic. Fine once in a
// while as a distractor, but a question full of them isn't testing the lecture.
const FILLER_OPTION_RE =
  /^(monitor the client( closely)?|provide emotional support|educate the client|document the (finding|findings|assessment)|maintain (client )?safety|follow (facility|agency) policy|reassure the client|continue to monitor|assess (the client'?s )?vital signs)\.?$/i;

// Words every nursing question uses; they say nothing about whether the stem
// is tied to THIS lecture.
const GENERIC_WORDS = new Set(
  (
    "client clients nurse nurses which following should first priority action actions best most likely indicates " +
    "requires immediate follow understanding further teaching statement statements finding findings assessment " +
    "assesses assessing admitted admission caring provider health care prescribed receiving reports report " +
    "notes noted taking hospital unit morning evening during after before about there their would could being " +
    "patient patients intervention interventions expected select apply response nursing appropriate"
  ).split(" "),
);

function words(s: string, min = 4): string[] {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= min);
}

function stemWords(s: string): Set<string> {
  return new Set(words(s));
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  return inter / (a.size + b.size - inter);
}

/** True when two stems are the same question, or nearly. */
export function sameStem(a: string, b: string) {
  return jaccard(stemWords(a), stemWords(b)) > 0.72;
}

function numbers(s: string): string[] {
  return (s.match(/\d+(?:\.\d+)?/g) || []).filter((n) => !/^(19|20)\d\d$/.test(n));
}

function shuffleOptions<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

type Draft = GenQuestion & Partial<Pick<QuestionDraft, "lecture_fact" | "trap">>;

/**
 * Zero-cost psychometric + grounding filter, based on NCSBN / nursing-faculty
 * item-writing rules and on what students flagged as "generic":
 * - Enforces exact MC (4 options, 1 correct) & SATA (5-6 options, 2+ correct, never all)
 * - Drops "all of the above", stub rationales, and near-duplicate stems in the same batch
 * - Drops items whose lecture_fact isn't actually in the lecture (made-up content)
 * - Penalizes stems with no lecture-specific detail, boilerplate options,
 *   length-giveaway bias, distractor-only absolute words, and pure recall stems
 * - Rewards verified slide/page/photo citations
 * - Shuffles option order to eliminate LLM answer-position bias
 */
// A term explained inside the question ("hyperkalemia (a high potassium level)", "which means...",
// "a drug used to...") hands the student the answer. Students called these "extremely easy".
const DEFINITION_GLOSS_RE =
  /\((?:a|an|the)\s[^)]{8,}\)|\((?:high|low|elevated|decreased|increased|too much|too little)\b[^)]*\)|\b(?:which|that)\s+(?:means|is defined as|refers to)\b|\bis defined as\b|\b(?:a|an)\s+(?:medication|drug|condition|hormone|enzyme)\s+(?:used|that is used|that|which)\s+(?:to|treats|causes|lowers|raises)\b/i;

export function validateQuizBatch(questions: Draft[], notes: string): GenQuestion[] {
  const validRefs = new Set<string>();
  for (const m of notes.matchAll(/^##\s*\[(Slide|Page|Photo|Transcript)\s+(\d+)\]/gim)) {
    validRefs.add(`${m[1].toLowerCase()} ${m[2]}`);
  }
  const noteWords = new Set(words(notes, 5));
  const noteNumbers = new Set(numbers(notes));

  const keptStems: Set<string>[] = [];

  const scored = questions
    .filter((q) => {
      if (!q.stem || q.stem.trim().length < 25) return false;
      const correctCount = q.options.filter((o) => o.correct).length;
      if (q.type === "mc") {
        if (q.options.length !== 4 || correctCount !== 1) return false;
      } else {
        if (q.options.length < 5 || q.options.length > 6) return false;
        if (correctCount < 2 || correctCount >= q.options.length) return false;
      }
      for (const o of q.options) {
        if (!o.text.trim() || BANNED_OPTION_RE.test(o.text)) return false;
        if (!o.rationale || o.rationale.trim().length < 24) return false;
      }
      // Grounding: the fact the item hinges on must come from the lecture.
      if (q.lecture_fact) {
        const factWords = words(q.lecture_fact, 5).filter((w) => !GENERIC_WORDS.has(w));
        const overlap = factWords.length ? factWords.filter((w) => noteWords.has(w)).length / factWords.length : 1;
        const factNums = numbers(q.lecture_fact.replace(/\b(Slide|Page|Photo|Transcript)s?\s+\d+/gi, ""));
        const numHit = factNums.length ? factNums.filter((n) => noteNumbers.has(n)).length / factNums.length : 1;
        if (overlap < 0.35 && numHit < 0.5) return false;
      }
      const sw = stemWords(q.stem);
      if (keptStems.some((prev) => jaccard(sw, prev) > 0.72)) return false;
      keptStems.push(sw);
      return true;
    })
    .map((q) => {
      let quality = 100;
      const key = q.options.filter((o) => o.correct);
      const distractors = q.options.filter((o) => !o.correct);

      // 1. MC length-giveaway bias (parallel construction check).
      if (q.type === "mc") {
        const avgDistLen = distractors.reduce((sum, o) => sum + o.text.length, 0) / distractors.length;
        if (key[0].text.length > avgDistLen * 1.75 && key[0].text.length - avgDistLen > 40) quality -= 35;
        // 2. Distractor-only absolute-word giveaway check.
        const distAbs = distractors.filter((o) => ABSOLUTE_RE.test(o.text)).length;
        if (distAbs >= 2 && !ABSOLUTE_RE.test(key[0].text)) quality -= 20;
      }

      // 3. Pure recall / definition stem penalty.
      if (PURE_RECALL_RE.test(q.stem.trim())) quality -= 25;

      // 3b. Definition giveaway in the stem or any option.
      if (DEFINITION_GLOSS_RE.test(q.stem) || q.options.some((o) => DEFINITION_GLOSS_RE.test(o.text))) quality -= 45;

      // 4. Specificity: does the stem use the lecture's own vocabulary?
      const lectureSpecific = words(q.stem, 5).filter((w) => !GENERIC_WORDS.has(w) && noteWords.has(w));
      if (new Set(lectureSpecific).size < 2) quality -= 30;

      // 5. Boilerplate options ("Monitor the client closely", "Provide emotional support").
      const filler = q.options.filter((o) => FILLER_OPTION_RE.test(o.text.trim())).length;
      quality -= Math.min(filler * 10, 30);
      if (key.some((o) => FILLER_OPTION_RE.test(o.text.trim()))) quality -= 15;

      // 6. Numbers in a correct answer should exist in the lecture (no invented thresholds).
      const keyNums = key.flatMap((o) => numbers(o.text));
      if (keyNums.length && keyNums.some((n) => !noteNumbers.has(n))) quality -= 20;

      // 7. Bonus for citing an actual [Slide N] / [Page N] / [Photo N] from the lecture.
      if (validRefs.size > 0) {
        const refMatch = q.source.match(/\b(Slide|Page|Photo|Transcript)s?\s+(\d+)/i);
        if (refMatch && validRefs.has(`${refMatch[1].toLowerCase()} ${refMatch[2]}`)) quality += 15;
        else quality -= 10;
      }

      // 8. Bonus when rationales themselves include slide/page citations.
      if (q.options.every((o) => CITATION_RE.test(o.rationale))) quality += 10;

      // 9. Bonus for application / analysis over pure recall.
      if (q.level !== "knowledge") quality += 10;

      const out: GenQuestion = {
        type: q.type,
        stem: q.stem,
        options: shuffleOptions(q.options),
        topic: q.topic,
        concept: q.concept,
        tip: q.tip,
        source: q.source,
        client_need: q.client_need,
        cjmm_step: q.cjmm_step,
        level: q.level,
        ...(q.lecture_fact ? { lecture_fact: q.lecture_fact } : {}),
        ...(q.trap ? { trap: q.trap } : {}),
      };
      return { q: out, quality };
    });

  // Highest quality first; drop clearly generic items when enough good ones remain.
  scored.sort((a, b) => b.quality - a.quality);
  const good = scored.filter((s) => s.quality >= 55);
  const keep = good.length >= Math.ceil(scored.length * 0.6) ? good : scored;
  return keep.map((s) => s.q);
}
