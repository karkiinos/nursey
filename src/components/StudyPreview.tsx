"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowRight, BookOpen, Check, ChevronLeft, ChevronRight, FileText, Highlighter, Layers, ListChecks, Play, RotateCw } from "lucide-react";

const TABS = [
  { title: "Study guide", icon: BookOpen },
  { title: "Flashcards", icon: Layers },
  { title: "Practice quiz", icon: ListChecks },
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
      <h3>Digoxin</h3>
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
      <h3>{QUESTION.ask}</h3>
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
      <div>
        <button type="button" aria-label="Previous card" onClick={() => shift(-1)}><ChevronLeft /></button>
        {at + 1} / {deck.length}
        <button type="button" aria-label="Next card" onClick={() => shift(1)}><ChevronRight /></button>
      </div>
    </div>
  );
}

/** A working piece of Nursely on the home page: highlight the guide, flip the cards, answer the question, or play the anatomy game. */
export default function StudyPreview({ onPlay }: { onPlay: () => void }) {
  const [tab, setTab] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const pick = (line: number) => setPicked((all) => (all.includes(line) ? all.filter((x) => x !== line) : [...all, line]));
  return (
    <div className="preview-frame" id="try">
      <div className="preview">
        <div className="preview-bar">
          <div role="group" aria-label="See what Nursely makes">
            {TABS.map(({ title, icon: Icon }, i) => (
              <button key={title} type="button" onClick={() => setTab(i)} aria-pressed={tab === i}>
                <Icon size={18} />
                {title}
                {i === 1 && picked.length > 0 && <em key={picked.length}>{picked.length}</em>}
              </button>
            ))}
            <button type="button" className="play-tab" onClick={onPlay}>
              <Play size={16} fill="currentColor" />
              Anatomy
            </button>
          </div>
        </div>
        <div key={tab} className="preview-body">
          <div>{tab === 0 ? <Guide picked={picked} onPick={pick} onCards={() => setTab(1)} /> : tab === 1 ? <Cards picked={picked} /> : <Practice />}</div>
          <Image src="/heart.webp" alt="" width={300} height={328} unoptimized />
        </div>
      </div>
    </div>
  );
}
