import type { GenQuestion } from "./schemas";

const BANNED_OPTION_RE = /\b(all of the above|none of the above|both [a-d] and [a-d])\b/i;

/**
 * Zero-cost psychometric filter based on NCSBN item-writing rules:
 * - Enforces exact MC (4 options, 1 correct) & SATA (5-6 options, 2+ correct, never all)
 * - Drops "all of the above" / stub rationales
 * - Flags extreme length giveaways where the key is >2.2x longer than distractors
 * - Ranks items with verified slide/page/photo citations first
 */
export function validateQuizBatch(questions: GenQuestion[], notes: string): GenQuestion[] {
  const validRefs = new Set<string>();
  for (const m of notes.matchAll(/^##\s*\[(Slide|Page|Photo)\s+(\d+)\]/gim)) {
    validRefs.add(`${m[1].toLowerCase()} ${m[2]}`);
  }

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
        if (!o.rationale || o.rationale.trim().length < 20) return false;
      }
      return true;
    })
    .map((q) => {
      let quality = 100;

      // Check MC length-giveaway bias (parallel construction check).
      if (q.type === "mc") {
        const key = q.options.find((o) => o.correct)!;
        const distractors = q.options.filter((o) => !o.correct);
        const avgDistLen = distractors.reduce((sum, o) => sum + o.text.length, 0) / distractors.length;
        if (key.text.length > avgDistLen * 2.2 && key.text.length - avgDistLen > 60) {
          quality -= 40;
        }
      }

      // Bonus for citing an actual [Slide N] / [Page N] / [Photo N] from the lecture.
      if (validRefs.size > 0) {
        const refMatch = q.source.match(/\b(Slide|Page|Photo)s?\s+(\d+)/i);
        if (refMatch && validRefs.has(`${refMatch[1].toLowerCase()} ${refMatch[2]}`)) {
          quality += 15;
        }
      }

      // Bonus for application / analysis over pure recall.
      if (q.level !== "knowledge") quality += 10;

      return { q, quality };
    });

  // Sort highest psychometric quality first; preserve all structurally valid items.
  scored.sort((a, b) => b.quality - a.quality);
  return scored.map((s) => s.q);
}
