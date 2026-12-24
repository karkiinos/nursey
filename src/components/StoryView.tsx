"use client";
import { useEffect, useMemo } from "react";
import StudyBear from "./StudyBear";
import { Md, SlidePicture } from "./Source";
import { Listen } from "./GuideView";
import { EstimatedProgress } from "./Progress";
import type { Lecture } from "@/lib/db";
import { isWritingStory, writeStory } from "@/lib/client";
import { useLiveText } from "@/lib/jobs";
import { useStudentProfile } from "@/lib/plans";

type Piece = { id: string; text: string; slide?: string };
type Chapter = { title: string; pieces: Piece[] };

const SLIDE_LINE = /^\[\[\s*((?:Slide|Page|Photo)\s+\d+)\s*\]\]$/i;

/** Splits the story into chapters, and chapters into paragraphs and slides. */
export function readStory(text: string): Chapter[] {
  const chapters: Chapter[] = [];
  for (const block of text.replace(/^(##\s.*)$/gm, "\n$1\n").replace(/^(\[\[.*\]\])$/gm, "\n$1\n").split(/\n\s*\n/)) {
    const t = block.trim();
    if (!t) continue;
    const title = t.match(/^##\s+(.+)$/)?.[1];
    if (title) {
      chapters.push({ title: title.replace(/\*\*/g, ""), pieces: [] });
      continue;
    }
    if (/^#\s/.test(t)) continue;
    if (/^\[\[?[^\]]*$/.test(t)) continue; // a slide marker that is still being written
    if (!chapters.length) chapters.push({ title: "", pieces: [] });
    const c = chapters[chapters.length - 1];
    c.pieces.push({ id: `story-${chapters.length}-${c.pieces.length}`, text: t, slide: t.match(SLIDE_LINE)?.[1] });
  }
  return chapters;
}

/** What Listen says: no symbols, and no "(Slide 4)" in the middle of a sentence. */
export const spoken = (s: string) =>
  s
    .replace(/\s*\((?:[^()]*\b(?:Slide|Page|Photo|Transcript)s?\s+\d[^()]*)\)/gi, "")
    .replace(/^>\s?/gm, "")
    .replace(/[*_`#]|\p{Extended_Pictographic}\uFE0F?/gu, "")
    .replace(/\s+/g, " ")
    .trim();

export default function StoryView({ lecture }: { lecture: Lecture }) {
  const { isPro } = useStudentProfile();
  const status = lecture.storyStatus;
  const writing = status === "writing";
  const text = useLiveText(`story:${lecture.id}`) ?? (lecture.story || "");
  const chapters = useMemo(() => {
    // A slide number that isn't in the lecture is a slip by the AI: leave it out.
    const real = new Set(Array.from(lecture.notes.matchAll(/^##\s*\[(?:Slide|Page|Photo)\s+(\d+)\]/gim), (m) => m[1]));
    return readStory(text).map((c) => ({ ...c, pieces: c.pieces.filter((p) => !p.slide || real.has(p.slide.match(/\d+/)![0])) }));
  }, [text, lecture.notes]);
  const sections = useMemo(
    () => chapters.map((c) => ({ title: c.title, paras: c.pieces.filter((p) => !p.slide).map((p) => ({ id: p.id, text: spoken(p.text), node: null })) })),
    [chapters],
  );
  // Resume if the page was refreshed mid-write (the job lives in one tab only).
  useEffect(() => {
    if (writing && !isWritingStory(lecture.id)) void writeStory(lecture.id);
  }, [writing, lecture.id]);

  if (!text && !writing) {
    return (
      <div className="card-cute pastel-lav rounded-[1.75rem] p-6 text-center sm:p-8">
        <StudyBear reading className="mx-auto mb-4 w-36" />
        <h2 className="mt-2 text-2xl text-ink">Your lecture, told as a story</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">
          For when the lecture didn&apos;t click. Short chapters in plain words, like a friend explaining it, with your professor&apos;s slides where they help. Takes about a minute.
        </p>
        {status === "error" && <p role="alert" className="mx-auto mt-3 max-w-md rounded-2xl bg-peach px-4 py-2 text-sm text-ink">{lecture.storyError}</p>}
        <button onClick={() => void writeStory(lecture.id)} className="btn-pink mt-5 rounded-full px-6 py-3 text-sm">
          {status === "error" ? "Try again" : "Write my lecture story"}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {writing && (
        <div className="card-cute pastel-butter rounded-[1.5rem] p-4 sm:p-5">
          <EstimatedProgress
            compact
            startedAt={lecture.storyStartedAt || Date.now()}
            estimateMs={75_000}
            messages={["Writing your lecture story…", "Finding where it all connects…", "Picking the slides worth seeing…", "Thinking of a good comparison…"]}
          />
        </div>
      )}
      {status === "error" && (
        <div role="alert" className="card-cute pastel-peach flex flex-wrap items-center gap-3 rounded-[1.5rem] p-4 text-sm text-ink">
          <span className="flex-1">The story stopped partway: {lecture.storyError}</span>
          <button onClick={() => void writeStory(lecture.id)} className="btn-pink rounded-full px-4 py-2 text-xs">Try again</button>
        </div>
      )}
      {!writing && (
        <div className="guide-tools">
          <Listen sections={sections} />
        </div>
      )}
      {chapters.map((c, i) => (
        <section key={i} className="card-cute rounded-[1.75rem] p-5 sm:p-8">
          {c.title && <h2 className="mb-4 text-2xl leading-snug text-ink">{c.title}</h2>}
          <div className="space-y-4 text-[1.06rem] leading-[1.75]">
            {c.pieces.map((p) =>
              p.slide ? (
                <SlidePicture key={p.id} lectureId={lecture.id} source={p.slide} link />
              ) : (
                <div key={p.id} id={`para-${p.id}`} className={/^>\s*💡/u.test(p.text) ? "rounded-2xl bg-lilac px-4 py-1.5" : "px-0.5"}>
                  <Md lectureId={lecture.id}>{p.text.replace(/^>\s?/gm, "")}</Md>
                </div>
              ),
            )}
          </div>
        </section>
      ))}
      {status === "done" && (
        <div className="text-center text-xs text-ink-mute">
          <p>The 💡 comparisons are there to help you picture it. Everything clinical comes from your lecture.</p>
          {isPro && (
            <button
              onClick={() => {
                if (confirm("Write a new story? It replaces this one.")) void writeStory(lecture.id);
              }}
              className="mt-2 font-bold underline hover:text-ink"
            >
              Write a new story
            </button>
          )}
        </div>
      )}
    </div>
  );
}
