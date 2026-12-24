/** Turns what the professor said (typed, pasted, or a captions file) into notes the AI can cite as "Transcript 3". */

const SECTION = 2500; // about two and a half minutes of talking, so a citation leads somewhere useful
export const MAX_TRANSCRIPT = 200_000;

/** Drops timestamps, cue numbers and speaker tags from Zoom, Teams, YouTube, .vtt and .srt transcripts. */
export function cleanTranscript(raw: string): string {
  const out: string[] = [];
  const stamp = "\\d{1,2}:\\d{2}(?::\\d{2})?(?:[.,]\\d{1,3})?";
  const lines = raw.replace(/\r/g, "").split("\n");
  for (let i = 0; i < lines.length; i++) {
    let s = lines[i].trim();
    if (!s || /^WEBVTT/.test(s) || /^(NOTE|STYLE|REGION)$/.test(s) || new RegExp(`^${stamp}\\s*-->`).test(s)) continue;
    if (/^\d+$/.test(s) && /-->/.test(lines[i + 1] ?? "")) continue; // cue number
    s = s.replace(/<[^>\n]{1,60}>/g, "").replace(new RegExp(`^[[(]?${stamp}[\\])]?\\s*`), "").trim();
    // Live captions often repeat the last line while the next one appears.
    if (s && s !== out[out.length - 1]) out.push(s);
  }
  return out.join(" ").replace(/\s+/g, " ").trim();
}

/** Numbered sections, cut at the end of a sentence where there is one. `from` = the first number to use. */
export function transcriptNotes(raw: string, room: number, from = 1): string {
  const intro =
    '> The "Transcript" sections below are what the professor said out loud in class. They were typed automatically, so a word may be misheard: where one disagrees with a slide, follow the slide.';
  let text = cleanTranscript(raw);
  const parts: string[] = [];
  let used = intro.length + 2;
  while (text) {
    let end = Math.min(SECTION, text.length);
    if (end < text.length) {
      const chunk = text.slice(0, SECTION);
      const stop = Math.max(chunk.lastIndexOf(". "), chunk.lastIndexOf("? "), chunk.lastIndexOf("! "));
      end = stop > SECTION / 2 ? stop + 1 : Math.max(chunk.lastIndexOf(" "), SECTION / 2);
    }
    const part = `## [Transcript ${from + parts.length}]\n${text.slice(0, end).trim()}`;
    if (used + part.length + 2 > room) {
      if (parts.length) parts.push("> ⚠️ The transcript was too long, so the end of it was left out.");
      break;
    }
    parts.push(part);
    used += part.length + 2;
    text = text.slice(end).trim();
  }
  return parts.length ? [intro, ...parts].join("\n\n") : "";
}

/** How many transcript sections these notes already have. */
export const transcriptCount = (notes: string) => (notes.match(/^## \[Transcript \d+\]/gm) ?? []).length;
