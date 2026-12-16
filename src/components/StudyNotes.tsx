"use client";
import { Highlighter, Layers, NotebookPen, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { addHighlight, addOwnCard, db, deleteHighlight, updateHighlight, type Card, type Highlight, type Lecture } from "@/lib/db";
import StudyDialog from "./StudyDialog";

const MAX_HIGHLIGHT = 800;

// ---------- Highlighting ----------

/**
 * Wrap study text so the student can select some of it and save it as a highlight or turn it into a flashcard.
 * Saved highlights are painted yellow wherever the same words appear again.
 */
export function Highlightable({ lectureId, from, children }: { lectureId: string; from: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<{ text: string; x: number; y: number } | null>(null);
  const [cardText, setCardText] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const highlights = useLiveQuery(async () => (await db.lectures.get(lectureId))?.highlights ?? [], [lectureId]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const look = () => {
      clearTimeout(timer);
      // Wait until she has finished dragging (or moving the handles on a phone).
      timer = setTimeout(() => {
        const s = window.getSelection();
        const text = s?.toString().replace(/\s+/g, " ").trim() ?? "";
        if (!s?.rangeCount || s.isCollapsed || text.length < 3 || !root.current?.contains(s.getRangeAt(0).commonAncestorContainer)) return setPicked(null);
        const box = s.getRangeAt(0).getBoundingClientRect();
        setPicked({
          text: text.slice(0, MAX_HIGHLIGHT),
          x: Math.min(Math.max(box.left + box.width / 2, 150), window.innerWidth - 150),
          y: Math.min(Math.max(box.bottom + 10, 10), window.innerHeight - 60),
        });
      }, 250);
    };
    const hide = () => setPicked(null);
    document.addEventListener("selectionchange", look);
    window.addEventListener("scroll", hide, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", look);
      window.removeEventListener("scroll", hide, true);
    };
  }, []);

  useEffect(() => {
    if (!root.current || !highlights) return;
    return paintHighlights(root.current, highlights.map((h) => h.text));
  }, [highlights]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const done = () => {
    window.getSelection()?.removeAllRanges();
    setPicked(null);
  };

  return (
    <div ref={root}>
      {children}
      {picked && (
        <div
          role="toolbar"
          aria-label="Selected text"
          className="fixed z-40 flex -translate-x-1/2 gap-1 whitespace-nowrap rounded-full bg-ink p-1 text-xs font-bold text-white shadow-lg"
          style={{ left: picked.x, top: picked.y }}
          onPointerDown={(e) => e.preventDefault() /* keeps the text selected */}
        >
          <button
            onClick={async () => {
              const { text } = picked;
              done();
              await addHighlight(lectureId, text, from);
              setToast("Highlight saved to My notes");
            }}
            className="flex items-center gap-1.5 rounded-full px-3 py-2 hover:bg-white/15"
          >
            <Highlighter size={14} /> Highlight
          </button>
          <button
            onClick={() => {
              setCardText(picked.text);
              done();
            }}
            className="flex items-center gap-1.5 rounded-full px-3 py-2 hover:bg-white/15"
          >
            <Layers size={14} /> Make flashcard
          </button>
        </div>
      )}
      {cardText !== null && (
        <CardDialog lectureId={lectureId} back={cardText} onClose={() => setCardText(null)} onSaved={() => setToast("Flashcard saved")} />
      )}
      {toast && (
        <div role="status" className="pop-in fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

/** Colours saved highlights without touching the page's own elements. Browsers without this feature just don't colour them. */
function paintHighlights(root: HTMLElement, texts: string[]) {
  if (typeof CSS === "undefined" || !("highlights" in CSS) || typeof window.Highlight === "undefined") return;
  const squash = (s: string) => s.replace(/\s+/g, "").toLowerCase();
  const wanted = [...new Set(texts.map(squash))].filter((t) => t.length > 2);
  const paint = () => {
    const ranges: Range[] = [];
    if (wanted.length) {
      // All the text with spaces removed, remembering where each letter came from, so a match can cross bold text and links.
      let all = "";
      const at: [Text, number][] = [];
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
        for (let i = 0; i < n.data.length; i++) {
          if (/\s/.test(n.data[i])) continue;
          all += n.data[i].toLowerCase()[0];
          at.push([n, i]);
        }
      }
      for (const w of wanted) {
        for (let i = all.indexOf(w); i >= 0; i = all.indexOf(w, i + w.length)) {
          const range = new Range();
          range.setStart(...at[i]);
          const [node, offset] = at[i + w.length - 1];
          range.setEnd(node, offset + 1);
          ranges.push(range);
        }
      }
    }
    CSS.highlights.set("nursely", new window.Highlight(...ranges));
  };
  paint();
  let timer: ReturnType<typeof setTimeout>;
  const watcher = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(paint, 150);
  });
  watcher.observe(root, { childList: true, subtree: true, characterData: true });
  return () => {
    clearTimeout(timer);
    watcher.disconnect();
    CSS.highlights.delete("nursely");
  };
}

// ---------- Her own flashcards ----------

/** Make a new flashcard, or edit one (pass card). */
export function CardDialog({ lectureId, card, back = "", onClose, onSaved }: { lectureId: string; card?: Card; back?: string; onClose: () => void; onSaved?: () => void }) {
  const [f, setF] = useState(card?.front ?? "");
  const [b, setB] = useState(card?.back ?? back);
  const field = "mt-1 w-full rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm leading-relaxed";
  return (
    <StudyDialog label={card ? "Edit flashcard" : "New flashcard"} onClose={onClose}>
      <form
        className="card-cute w-full max-w-lg space-y-4 rounded-3xl p-6 text-left"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!f.trim() || !b.trim()) return;
          if (card) await db.cards.update(card.id, { front: f.trim(), back: b.trim() });
          else await addOwnCard(lectureId, f, b);
          onSaved?.();
          onClose();
        }}
      >
        <h2 className="text-xl text-ink">{card ? "Edit flashcard" : "New flashcard"}</h2>
        <label className="block text-sm font-bold text-ink">
          Front (the question)
          <textarea autoFocus rows={2} maxLength={1000} value={f} onChange={(e) => setF(e.target.value)} placeholder="What should you check before giving digoxin?" className={field} />
        </label>
        <label className="block text-sm font-bold text-ink">
          Back (the answer)
          <textarea rows={4} maxLength={2000} value={b} onChange={(e) => setB(e.target.value)} placeholder="Apical pulse for 1 full minute" className={field} />
        </label>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {card && (
            <button
              type="button"
              onClick={async () => {
                if (!confirm("Delete this flashcard?")) return;
                await db.cards.delete(card.id);
                onClose();
              }}
              className="mr-auto text-xs font-bold text-rose-600"
            >
              Delete card
            </button>
          )}
          <button type="button" onClick={onClose} className="btn-soft rounded-full px-5 py-2 text-sm font-bold">Cancel</button>
          <button type="submit" disabled={!f.trim() || !b.trim()} className="btn-pink rounded-full px-5 py-2 text-sm font-bold disabled:opacity-40">Save</button>
        </div>
      </form>
    </StudyDialog>
  );
}

// ---------- Notes ----------

/** A text box that saves by itself shortly after she stops typing, and when it leaves the screen. Give it a key per thing it edits. */
export function AutoSaveText({ value, save, label, placeholder, className }: { value: string; save: (text: string) => Promise<unknown>; label: ReactNode; placeholder: string; className: string }) {
  const [text, setText] = useState(value);
  const [saved, setSaved] = useState(true);
  const [failed, setFailed] = useState(false);
  // The newest text not yet saved (null = all saved).
  const unsaved = useRef<string | null>(null);
  const saver = useRef(save);
  useEffect(() => {
    saver.current = save;
  });
  useEffect(() => {
    if (saved) return;
    const t = setTimeout(async () => {
      try {
        await saver.current(text);
        setFailed(false);
      } catch {
        return setFailed(true);
      }
      // Only "Saved" if she didn't type more while this was saving.
      if (unsaved.current === text) {
        unsaved.current = null;
        setSaved(true);
      }
    }, 600);
    return () => clearTimeout(t);
  }, [text, saved]);
  useEffect(
    () => () => {
      if (unsaved.current !== null) void saver.current(unsaved.current);
    },
    [],
  );
  return (
    <label className="block text-left">
      <span className="mb-2 flex justify-between gap-3 text-sm">
        <span className="font-bold text-ink">{label}</span>
        <span className="shrink-0 text-xs text-ink-mute">{failed ? "Couldn't save on this device" : saved ? "Saved 💗" : "Saving…"}</span>
      </span>
      <textarea
        value={text}
        onChange={(e) => {
          unsaved.current = e.target.value;
          setText(e.target.value);
          setSaved(false);
        }}
        placeholder={placeholder}
        className={`w-full rounded-2xl border border-brand-200 bg-white p-3.5 text-sm leading-relaxed ${className}`}
      />
    </label>
  );
}

function LectureNotesBox({ lecture, className }: { lecture: Lecture; className: string }) {
  return (
    <AutoSaveText
      key={lecture.id}
      value={lecture.myNotes || ""}
      save={(myNotes) => db.lectures.update(lecture.id, { myNotes })}
      label="Your notes for this lecture"
      placeholder="Type anything: what your professor hinted for the exam, mnemonics, clinical pearls…"
      className={className}
    />
  );
}

/** The "My notes" tab: free notes plus everything she highlighted. */
export function MyNotes({ lecture }: { lecture: Lecture }) {
  const [cardFor, setCardFor] = useState<Highlight | null>(null);
  const highlights = lecture.highlights ?? [];
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="card-cute rounded-3xl p-5">
        <LectureNotesBox lecture={lecture} className="h-[50vh] resize-none" />
        <p className="mt-2 text-xs text-ink-soft">New quiz questions lean toward what you write and highlight here.</p>
      </div>
      <div className="card-cute rounded-3xl p-5">
        <h2 className="text-sm font-bold text-ink">Highlights{highlights.length ? ` (${highlights.length})` : ""}</h2>
        {!highlights.length && (
          <p className="mt-2 text-sm text-ink-soft">Select any text in your study guide, flashcards or quiz answers, then tap Highlight. It shows up here.</p>
        )}
        <ul className="mt-3 space-y-3">
          {[...highlights].reverse().map((h) => (
            <li key={h.id} className="rounded-2xl border-[1.5px] border-line p-3.5">
              <p className="border-l-4 border-amber-300 pl-3 text-sm leading-relaxed text-ink">{h.text}</p>
              <input
                defaultValue={h.note ?? ""}
                maxLength={300}
                aria-label="Note on this highlight"
                placeholder="Add a note…"
                onBlur={(e) => {
                  if (e.target.value !== (h.note ?? "")) void updateHighlight(lecture.id, h.id, e.target.value);
                }}
                className="mt-2.5 w-full rounded-xl border border-brand-200 bg-white px-3 py-1.5 text-sm"
              />
              <div className="mt-2 flex items-center gap-3 text-xs font-bold">
                <button onClick={() => setCardFor(h)} className="text-brand-700 hover:underline">Make flashcard</button>
                <span className="font-normal text-ink-mute">{h.from}</span>
                <button onClick={() => void deleteHighlight(lecture.id, h.id)} aria-label="Delete highlight" className="ml-auto p-1 text-ink-mute hover:text-rose-600"><Trash2 size={15} /></button>
              </div>
            </li>
          ))}
        </ul>
      </div>
      {cardFor && <CardDialog lectureId={lecture.id} back={cardFor.note ? `${cardFor.text}\n${cardFor.note}` : cardFor.text} onClose={() => setCardFor(null)} />}
    </div>
  );
}

/** Notes next to a quiz question, folded away until she wants them. */
export function QuizNotes({ lectureId }: { lectureId: string }) {
  const lecture = useLiveQuery(() => db.lectures.get(lectureId), [lectureId]);
  const [open, setOpen] = useState(false);
  const [making, setMaking] = useState(false);
  if (!lecture) return null;
  return (
    <div className="card-cute mt-4 rounded-3xl p-4">
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex items-center gap-2 text-sm font-extrabold text-ink">
          <NotebookPen size={18} /> {open ? "Hide my notes" : "My notes"}
        </button>
        <button onClick={() => setMaking(true)} className="btn-soft ml-auto rounded-full px-3.5 py-1.5 text-xs font-bold">+ New flashcard</button>
      </div>
      {open && <div className="mt-3"><LectureNotesBox lecture={lecture} className="h-40 resize-y" /></div>}
      {making && <CardDialog lectureId={lectureId} onClose={() => setMaking(false)} />}
    </div>
  );
}
