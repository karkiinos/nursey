"use client";
import { Children, createContext, memo, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { db, type Lecture, type StoredFile } from "@/lib/db";
import { fileFor, firstRef, slidePic, type SlideKind, type SlidePic } from "@/lib/slides";

/** Markdown; pass lectureId to make "Slide 12" style citations clickable. */
export function Md({ children, lectureId }: { children: string; lectureId?: string }) {
  const parts = useMemo(() => (/^(```|~~~)/m.test(children) ? [children] : children.split(/\n(?=## )/)), [children]);
  return (
    <div className="prose-n">
      {parts.map((text, i) => (
        <MdPart key={i} text={text} lectureId={lectureId} />
      ))}
    </div>
  );
}

const MdPart = memo(function MdPart({ text, lectureId }: { text: string; lectureId?: string }) {
  const cite = (kids: ReactNode) =>
    lectureId ? Children.map(kids, (c) => (typeof c === "string" ? <Cited text={c} lectureId={lectureId} /> : c)) : kids;
  return (
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={
          lectureId
            ? {
                p: ({ children }) => <p>{cite(children)}</p>,
                li: ({ children }) => <li>{cite(children)}</li>,
                td: ({ children }) => <td>{cite(children)}</td>,
                strong: ({ children }) => <strong>{cite(children)}</strong>,
              }
            : undefined
        }
      >
        {text}
      </ReactMarkdown>
  );
});

type Ref = { lectureId: string; kind: SlideKind | "Transcript"; n: number };
const Ctx = createContext<(r: Ref) => void>(() => {});

/** Wrap a screen so any "Slide 12" / "Page 4" / "Photo 2" citation can open the original. */
export function SourceProvider({ children }: { children: ReactNode }) {
  const [ref, setRef] = useState<Ref | null>(null);
  return (
    <Ctx.Provider value={setRef}>
      {children}
      {ref && <SourceModal r={ref} onClose={() => setRef(null)} />}
    </Ctx.Provider>
  );
}

const CITE = /\b(Slides?|Pages?|Photos?|Transcripts?|Image on Slide)\s+(\d+)(?:\s*[-–]\s*\d+)?/g;

/** Renders text with clickable slide/page/photo citations. */
export function Cited({ text, lectureId, className }: { text: string; lectureId: string; className?: string }) {
  const open = useContext(Ctx);
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(CITE)) {
    parts.push(text.slice(last, m.index));
    const word = m[1].toLowerCase();
    const kind: Ref["kind"] = word.startsWith("transcript") ? "Transcript" : word.startsWith("photo") ? "Photo" : word.startsWith("page") ? "Page" : "Slide";
    parts.push(
      <button
        key={m.index}
        onClick={(e) => {
          e.stopPropagation();
          open({ lectureId, kind, n: Number(m[2]) });
        }}
        className="inline-flex items-center rounded-full bg-brand-200 px-1.5 py-px text-[0.85em] font-extrabold text-ink transition hover:bg-brand-300"
      >
        {m[0]}
      </button>,
    );
    last = m.index! + m[0].length;
  }
  parts.push(text.slice(last));
  return <span className={className}>{parts}</span>;
}

/**
 * The original slide a citation points to, as a picture. Shows nothing if there isn't one we can be sure of
 * (with `link`, a small button to the slide's words instead). Tapping it opens the slide with its text.
 */
export function SlidePicture({ lectureId, source, link, still }: { lectureId: string; source: string | undefined; link?: boolean; still?: boolean }) {
  const open = useContext(Ctx);
  const ref = firstRef(source);
  const kind = ref?.kind;
  const n = ref?.n;
  const [pic, setPic] = useState<(SlidePic & { url: string }) | null>();
  useEffect(() => {
    setPic(undefined);
    if (!kind || !n) return setPic(null);
    let gone = false;
    let url = "";
    void slidePic(lectureId, { kind, n }).then((p) => {
      if (gone) return;
      if (p) url = URL.createObjectURL(p.blob);
      setPic(p && { ...p, url });
    });
    return () => {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [lectureId, kind, n]);

  if (!kind || !n) return null;
  if (pic === undefined) return link ? <div className="h-40 animate-pulse rounded-2xl bg-brand-50" aria-hidden /> : null;
  if (!pic) return link ? <p className="text-sm font-bold"><Cited text={`${kind} ${n}`} lectureId={lectureId} /></p> : null;
  // eslint-disable-next-line @next/next/no-img-element
  const img = <img src={pic.url} alt={`${pic.whole ? "" : "Picture from "}${kind} ${n} of your lecture`} className="mx-auto max-h-[60vh] w-auto max-w-full" />;
  const box = "block w-full overflow-hidden rounded-2xl border-[1.5px] border-line bg-white text-center";
  if (still) return <div className={`${box} mb-3`}>{img}</div>;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        open({ lectureId, kind, n });
      }}
      className={`${box} relative transition hover:border-brand-500`}
    >
      {img}
      <span className="block border-t border-line px-3 py-1.5 text-xs font-bold text-ink-soft">{pic.whole ? `${kind} ${n}` : `Picture from ${kind} ${n}`}</span>
    </button>
  );
}

function section(notes: string, kind: string, n: number) {
  const re = new RegExp(`^##\\s*\\[${kind}\\s+${n}\\][^\\n]*\\n([\\s\\S]*?)(?=^##\\s*\\[|$(?![\\s\\S]))`, "m");
  return notes.match(re)?.[1]?.trim();
}

function SourceModal({ r, onClose }: { r: Ref; onClose: () => void }) {
  const [lec, setLec] = useState<Lecture>();
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    // If the popup closes before loading finishes, the loader must not make links nobody will free.
    let cancelled = false;
    let made: string[] = [];
    (async () => {
      const lecture = await db.lectures.get(r.lectureId);
      const fs = (await db.files.where({ lectureId: r.lectureId }).toArray()).sort((a, b) => a.addedAt - b.addedAt);
      if (cancelled) return;
      setLec(lecture);
      setFiles(fs);
      const u: Record<string, string> = {};
      for (const f of fs) u[f.id] = URL.createObjectURL(f.blob);
      made = Object.values(u);
      setUrls(u);
    })();
    return () => {
      cancelled = true;
      made.forEach(URL.revokeObjectURL);
    };
  }, [r.lectureId]);

  const text = lec && (section(lec.notes, r.kind, r.n) || (r.kind === "Slide" ? section(lec.notes, "Page", r.n) : r.kind === "Page" ? section(lec.notes, "Slide", r.n) : undefined));
  // Only a PDF this marker surely points into: with two PDFs, "Page 4" could open the wrong one.
  const file = r.kind === "Photo" || r.kind === "Transcript" ? undefined : fileFor(r.kind, files.filter((f) => f.kind === "document"));
  const pdf = file && (file.mime === "application/pdf" || /\.pdf$/i.test(file.name)) ? file : undefined;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-3 backdrop-blur-xs" onClick={onClose}>
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto card-cute rounded-3xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-extrabold text-brand-900">
            📌 {r.kind} {r.n} <span className="font-normal text-ink-mute">· {lec?.title}</span>
          </h3>
          <button onClick={onClose} className="rounded-full px-2 py-0.5 text-ink-mute hover:bg-brand-50 hover:text-brand-900" aria-label="Close">✕</button>
        </div>
        <SlidePicture lectureId={r.lectureId} source={`${r.kind} ${r.n}`} still />
        {text ? <Md>{text}</Md> : <p className="text-sm text-ink-soft">Couldn&apos;t find that exact section in the notes.</p>}
        {pdf && urls[pdf.id] && (
          <a href={`${urls[pdf.id]}#page=${r.n}`} target="_blank" rel="noreferrer" className="mt-4 inline-block rounded-xl border border-brand-300 bg-brand-50 px-3.5 py-1.5 text-sm font-semibold text-brand-700 hover:bg-brand-100">
            Open page {r.n} of the original PDF ↗
          </a>
        )}
      </div>
    </div>
  );
}
