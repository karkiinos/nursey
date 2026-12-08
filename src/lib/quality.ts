import type { GenQuestion } from "./schemas";

const BANNED_OPTION_RE = /\b(all of the above|none of the above|both [a-d] and [a-d])\b/i;
const ABSOLUTE_RE = /\b(always|never|only|all|none|every|completely)\b/i;
const PURE_RECALL_RE = /^(what is|define|list the|which of the following is the definition|what class of drug is)\b/i;
const CITATION_RE = /\b(Slide|Page|Photo)s?\s+\d+/i;

function stemWords(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 3),
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  return inter / (a.size + b.size - inter);
}

function shuffleOptions<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Zero-cost psychometric filter based on NCSBN / nursing-faculty item-writing rules:
 * - Enforces exact MC (4 options, 1 correct) & SATA (5-6 options, 2+ correct, never all)
 * - Drops "all of the above", stub rationales, and near-duplicate stems in the same batch
 * - Penalizes length-giveaway bias, distractor-only absolute words, and pure recall stems
 * - Rewards verified slide/page/photo citations in both source and rationales
 * - Shuffles option order to eliminate LLM answer-position bias (e.g. clustering on B/C)
 */
export function validateQuizBatch(questions: GenQuestion[], notes: string): GenQuestion[] {
  const validRefs = new Set<string>();
  for (const m of notes.matchAll(/^##\s*\[(Slide|Page|Photo)\s+(\d+)\]/gim)) {
    validRefs.add(`${m[1].toLowerCase()} ${m[2]}`);
  }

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
      // Every option must have real text, no banned phrases, and a real rationale.
      for (const o of q.options) {
        if (!o.text.trim() || BANNED_OPTION_RE.test(o.text)) return false;
        if (!o.rationale || o.rationale.trim().length < 24) return false;
      }
      // Drop near-duplicate stems within the same generated batch.
      const words = stemWords(q.stem);
      if (keptStems.some((prev) => jaccard(words, prev) > 0.72)) return false;
      keptStems.push(words);
      return true;
    })
    .map((q) => {
      let quality = 100;

      // 1. MC length-giveaway bias (parallel construction check).
      if (q.type === "mc") {
        const key = q.options.find((o) => o.correct)!;
        const distractors = q.options.filter((o) => !o.correct);
        const avgDistLen = distractors.reduce((sum, o) => sum + o.text.length, 0) / distractors.length;
        if (key.text.length > avgDistLen * 1.75 && key.text.length - avgDistLen > 40) {
          quality -= 35;
        }
        // 2. Distractor-only absolute-word giveaway check.
        const distAbs = distractors.filter((o) => ABSOLUTE_RE.test(o.text)).length;
        if (distAbs >= 2 && !ABSOLUTE_RE.test(key.text)) {
          quality -= 20;
        }
      }

      // 3. Pure recall / definition stem penalty.
      if (PURE_RECALL_RE.test(q.stem.trim())) {
        quality -= 25;
      }

      // 4. Bonus for citing an actual [Slide N] / [Page N] / [Photo N] from the lecture.
      if (validRefs.size > 0) {
        const refMatch = q.source.match(/\b(Slide|Page|Photo)s?\s+(\d+)/i);
        if (refMatch && validRefs.has(`${refMatch[1].toLowerCase()} ${refMatch[2]}`)) {
          quality += 15;
        }
      }

      // 5. Bonus when rationales themselves include slide/page citations.
      if (q.options.every((o) => CITATION_RE.test(o.rationale))) {
        quality += 10;
      }

      // 6. Bonus for application / analysis over pure recall.
      if (q.level !== "knowledge") quality += 10;

      // 7. Shuffle options to neutralize LLM position bias.
      return { q: { ...q, options: shuffleOptions(q.options) }, quality };
    });

  // Sort highest psychometric quality first; preserve all structurally valid items.
  scored.sort((a, b) => b.quality - a.quality);
  return scored.map((s) => s.q);
}
