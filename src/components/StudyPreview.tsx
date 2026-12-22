"use client";

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import Image from "next/image";
import { ArrowRight, Bone, BookOpen, Check, ChevronLeft, ChevronRight, FileText, Highlighter, Layers, ListChecks, Play, RotateCw } from "lucide-react";

const SLIDES = [
  { id: "guide", title: "Study guide", does: "Tap to highlight", icon: BookOpen, says: "Your slides become a study guide." },
  { id: "cards", title: "Flashcards", does: "Tap to flip", icon: Layers, says: "Highlight a line, get a flashcard." },
  { id: "quiz", title: "Practice quiz", does: "Pick an answer", icon: ListChecks, says: "Practice with questions like the NCLEX." },
  { id: "anatomy", title: "Anatomy game", does: "Name the bone", icon: Bone, says: "Learn your bones by playing." },
];

/** Lines of the sample study guide. A highlighted line becomes the card next to it. */
const LINES = [
  { head: "Hold parameter", text: "Count the apical pulse for a full minute. Hold if it's under 60 in an adult.", front: "When do you hold digoxin for an adult?", back: "Apical pulse under 60. Count it for a full minute." },
  { head: "Check first", text: "Potassium. A low level makes toxicity more likely.", front: "Which electrolyte do you check before digoxin?", back: "Potassium. A low level makes toxicity more likely." },
  { head: "Early toxicity", text: "Nausea, vomiting, and yellow-green halos around lights.", front: "What are the early signs of digoxin toxicity?", back: "Nausea, vomiting, and yellow-green halos around lights." },
  { head: "Therapeutic level", text: "0.5 to 2 ng/mL.", front: "What is the therapeutic level of digoxin?", back: "0.5 to 2 ng/mL" },
];

const QUESTION = {
  ask: "A client taking digoxin has an apical pulse of 52. What should the nurse do first?",
  options: [
    ["Give the dose and recheck in an hour", "A pulse under 60 is a reason to hold it, not to give it."],
    ["Hold the dose and notify the provider", "Right. The pulse is under 60, so hold the dose and call the provider."],
    ["Give half of the dose", "A nurse can't change a dose without an order."],
    ["Ask the client to walk, then recheck", "That raises the pulse for a moment but doesn't make the dose safe."],
  ],
  right: 1,
};

function Guide({ picked, onPick, onCards }: { picked: number[]; onPick: (line: number) => void; onCards: () => void }) {
  return (
    <>
      <h4>Digoxin</h4>
      <p className="source">
        <FileText size={16} /> Lecture 04 · Cardiac Meds.pdf
      </p>
      <ul className="guide-lines">
        {LINES.map((line, i) => (
          <li key={line.head}>
            <button type="button" aria-pressed={picked.includes(i)} onClick={() => onPick(i)}>
              <b>{line.head}</b>
              <span><mark>{line.text}</mark></span>
            </button>
          </li>
        ))}
      </ul>
      <div className="guide-foot" aria-live="polite">
        {picked.length ? (
          <button key={picked.length} type="button" className="to-cards" onClick={onCards}>
            <Layers size={17} /> {picked.length === 1 ? "Open your flashcard" : `Open your ${picked.length} flashcards`} <ArrowRight size={16} />
          </button>
        ) : (
          <p><Highlighter size={17} /> Try it: tap a line to highlight it and make a flashcard</p>
        )}
      </div>
    </>
  );
}

function Practice() {
  const [answer, setAnswer] = useState<number>();
  return (
    <div className="practice">
      <h4>{QUESTION.ask}</h4>
      <div>
        {QUESTION.options.map(([name], i) => (
          <button key={name} type="button" aria-pressed={answer === i} className={answer === i ? (i === QUESTION.right ? "right" : "wrong") : ""} onClick={() => setAnswer(i)}>
            <span>{String.fromCharCode(65 + i)}</span>
            {name}
            {answer === i && i === QUESTION.right && <Check size={18} />}
          </button>
        ))}
      </div>
      <p aria-live="polite">{answer === undefined ? "Every option gets its own explanation." : QUESTION.options[answer][1]}</p>
    </div>
  );
}

function Cards({ picked }: { picked: number[] }) {
  const deck = picked.length ? picked : LINES.map((_, i) => i);
  const [at, setAt] = useState(0);
  const [back, setBack] = useState(false);
  const card = LINES[deck[at]];
  const shift = (by: number) => {
    setAt((at + by + deck.length) % deck.length);
    setBack(false);
  };
  return (
    <div className="study-cards">
      <p className="deck-name">{picked.length ? "Made from your highlights" : "Made from your lecture"}</p>
      <button type="button" className={back ? "flipped" : ""} onClick={() => setBack(!back)}>
        <span className="card-side" aria-hidden={back}><strong>{card.front}</strong><small><RotateCw size={15} /> Tap to flip</small></span>
        <span className="card-side back" aria-hidden={!back}><strong>{card.back}</strong></span>
      </button>
      {deck.length > 1 && (
        <div>
          <button type="button" aria-label="Previous card" onClick={() => shift(-1)}><ChevronLeft /></button>
          {at + 1} / {deck.length}
          <button type="button" aria-label="Next card" onClick={() => shift(1)}><ChevronRight /></button>
        </div>
      )}
    </div>
  );
}

function Bones({ onPlay }: { onPlay: () => void }) {
  return (
    <>
      <Image src="/anatomy/shoulder.webp" alt="A 3D shoulder with one bone glowing green" width={560} height={560} unoptimized />
      <div className="bone-ask">
        <h4>What is the green bone called?</h4>
        <span className="bone-dots" aria-hidden>{[..."scapula"].map((_, i) => <i key={i} />)}</span>
        <p>Turn the body around, then type the name. Five questions, no account needed.</p>
        <button type="button" className="play-big" onClick={onPlay}><Play size={20} fill="currentColor" /> Play now</button>
      </div>
    </>
  );
}

/** Nursely to try on the home page. Swipe, drag, or use the big buttons: guide, cards, quiz, anatomy game. */
export default function StudyPreview({ onPlay }: { onPlay: () => void }) {
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [hint, setHint] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const pick = (line: number) => setPicked((all) => (all.includes(line) ? all.filter((x) => x !== line) : [...all, line]));

  const go = (to: number) => {
    const el = track.current!;
    const slide = el.children[Math.max(0, Math.min(SLIDES.length - 1, to))] as HTMLElement;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: slide.offsetLeft - el.offsetLeft - (el.clientWidth - slide.offsetWidth) / 2, behavior: calm ? "instant" : "smooth" });
  };

  useEffect(() => {
    const el = track.current!;
    const middle = new IntersectionObserver(
      (seen) => seen.forEach((s) => s.isIntersecting && setAt([...el.children].indexOf(s.target))),
      { root: el, rootMargin: "0px -49% 0px -49%" },
    );
    [...el.children].forEach((slide) => middle.observe(slide));
    const arrive = new IntersectionObserver(
      ([s]) => {
        if (!s.isIntersecting) return;
        setHint(true);
        arrive.disconnect();
      },
      { threshold: 0.5 },
    );
    arrive.observe(el);
    return () => [middle, arrive].forEach((o) => o.disconnect());
  }, []);

  // Phones and trackpads swipe by themselves; this lets a mouse drag the slides too.
  const down = (e: PointerEvent) => {
    drag.current = e.pointerType === "mouse" && e.button === 0 ? { x: e.clientX, left: track.current!.scrollLeft, moved: false } : null;
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || !(e.buttons & 1)) return;
    const by = e.clientX - d.x;
    if (!d.moved && Math.abs(by) < 8) return;
    if (!d.moved) {
      d.moved = true;
      track.current!.classList.add("dragging");
      track.current!.setPointerCapture(e.pointerId);
    }
    track.current!.scrollLeft = d.left - by;
  };
  const start = useRef(0);
  const up = (e: PointerEvent) => {
    const d = drag.current;
    if (!d?.moved) return;
    const by = e.clientX - d.x;
    go(Math.abs(by) > 60 ? start.current - Math.sign(by) : start.current);
    // Snapping back on straight away would jump there instead of sliding.
    setTimeout(() => track.current?.classList.remove("dragging"), 550);
    setTimeout(() => (drag.current = null));
  };
  /** The end of a drag isn't a click, and a click on a slide at the side brings it to the middle. */
  const click = (e: MouseEvent) => {
    const slide = [...track.current!.children].findIndex((s) => s.contains(e.target as Node));
    const dragged = drag.current?.moved;
    drag.current = null;
    if (!dragged && (slide < 0 || slide === at)) return;
    e.preventDefault();
    e.stopPropagation();
    if (!dragged) go(slide);
  };

  const inside: ReactNode[] = [
    <Guide key="guide" picked={picked} onPick={pick} onCards={() => go(1)} />,
    <Cards key={picked.join()} picked={picked} />,
    <Practice key="quiz" />,
    <Bones key="bones" onPlay={onPlay} />,
  ];
  return (
    <div className="tour" id="try">
      <div className="tour-tabs" role="group" aria-label="See what Nursely makes">
        {SLIDES.map(({ id, title, does, icon: Icon }, i) => (
          <button key={id} type="button" className={`tone-${id}`} aria-pressed={at === i} onClick={() => go(i)}>
            <span><Icon size={25} /></span>
            <span><b>{title}</b><small>{does}</small></span>
            {i === 1 && picked.length > 0 && <em key={picked.length}>{picked.length}</em>}
          </button>
        ))}
      </div>
      <div
        ref={track}
        className={hint ? "tour-track hint" : "tour-track"}
        onPointerDown={(e) => {
          start.current = at;
          down(e);
        }}
        onPointerMove={move}
        onPointerUp={up}
        onClickCapture={click}
      >
        {SLIDES.map(({ id, title, says }, i) => (
          <article key={id} className={`slide tone-${id} ${at === i ? "current" : ""}`} aria-label={title}>
            <header><h3>{says}</h3></header>
            <div className="slide-body">
              {i === 0 ? (
                <>
                  <div>{inside[0]}</div>
                  <Image src="/heart.webp" alt="" width={300} height={328} unoptimized draggable={false} />
                </>
              ) : (
                inside[i]
              )}
            </div>
          </article>
        ))}
      </div>
      {at > 0 && <button type="button" className="tour-arrow prev" aria-label={`Back to ${SLIDES[at - 1].title}`} onClick={() => go(at - 1)}><ChevronLeft size={30} /></button>}
      {at < SLIDES.length - 1 && <button type="button" className="tour-arrow next" aria-label={`Next: ${SLIDES[at + 1].title}`} onClick={() => go(at + 1)}><ChevronRight size={30} /></button>}
    </div>
  );
}
