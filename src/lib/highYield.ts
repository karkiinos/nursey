import type { Guide } from "./schemas";

const COMMON = new Set("with that this from when which their them then than have must should nurse client clients patient patients before after into about also most more only does what will been were they your slide slides page pages photo transcript".split(" "));
/** The words that carry meaning, cut short so "monitoring" and "monitor" match. */
const words = (s: string) => new Set((s.toLowerCase().match(/[a-z][a-z-]{3,}|\d+(?:\.\d+)?/g) ?? []).filter((w) => !COMMON.has(w)).map((w) => w.slice(0, 6)));
function markers(s: string) {
  const out = new Set<string>();
  for (const m of s.matchAll(/\b(slide|page|photo|transcript)s?\s+(\d+)(?:\s*[-–]\s*(\d+))?/gi)) {
    for (let n = Number(m[2]); n <= Math.min(Number(m[3] ?? m[2]), Number(m[2]) + 50); n++) out.add(`${m[1].toLowerCase()} ${n}`);
  }
  return out;
}

/** True when a question tests one of the study guide's own "High-yield exam points": same slide, same fact. */
export function isHighYield(q: { lecture_fact?: string; source: string; concept: string }, guide: Guide | undefined): boolean {
  if (!guide) return false;
  const cited = markers(`${q.source} ${q.lecture_fact ?? ""}`);
  const said = words(`${(q.lecture_fact ?? "").replace(/\b(slide|page|photo|transcript)s?\s+\d+/gi, "")} ${q.concept}`);
  return guide.key_points.some((k) => {
    if (![...markers(k.source)].some((m) => cited.has(m))) return false;
    const point = words(k.point);
    const shared = [...point].filter((w) => said.has(w)).length;
    return shared >= 2 && shared >= point.size * 0.4;
  });
}
