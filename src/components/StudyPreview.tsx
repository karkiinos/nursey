import { useState } from "react";
import Image from "next/image";
import {
  BookOpen,
  Layers,
  ListChecks,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  Check,
  FileText,
  ArrowRight,
} from "lucide-react";
const tabs = [
  { title: "Study guide", icon: BookOpen },
  { title: "Practice quiz", icon: ListChecks },
  { title: "Flashcards", icon: Layers },
];
const chambers = [
  ["Right atrium", "Receives oxygen-poor blood from the body."],
  ["Right ventricle", "Pumps oxygen-poor blood to the lungs."],
  ["Left atrium", "Receives oxygen-rich blood from the lungs."],
  ["Left ventricle", "Pumps oxygen-rich blood to the body."],
];

function Practice() {
  const [answer, setAnswer] = useState<number>();
  return (
    <div className="practice">
      <h3>Which chamber pumps oxygen-rich blood into the aorta?</h3>
      <div>
        {chambers.map(([name], i) => (
          <button key={name} aria-pressed={answer === i} onClick={() => setAnswer(i)}>
            <span>{String.fromCharCode(65 + i)}</span>
            {name}
            {answer === i && i === 3 && <Check size={18} />}
          </button>
        ))}
      </div>
      <p aria-live="polite">
        {answer !== undefined &&
          (answer === 3
            ? "Correct! The left ventricle pumps blood through the aorta to the body."
            : "Try again. " + chambers[answer][1])}
      </p>
    </div>
  );
}
function Cards() {
  const [card, setCard] = useState(0);
  const [back, setBack] = useState(false);
  function shift(dir: number) {
    setCard((card + dir + chambers.length) % chambers.length);
    setBack(false);
  }
  return (
    <div className="study-cards">
      <button onClick={() => setBack(!back)}>
        <strong>{chambers[card][back ? 1 : 0]}</strong>
        <span>
          <RotateCw size={16} /> Flip card
        </span>
      </button>
      <div>
        <button aria-label="Previous card" onClick={() => shift(-1)}>
          <ChevronLeft />
        </button>
        {card + 1} / {chambers.length}
        <button aria-label="Next card" onClick={() => shift(1)}>
          <ChevronRight />
        </button>
      </div>
    </div>
  );
}
export default function StudyPreview() {
  const [tab, setTab] = useState(0);
  return (
    <div className="preview-frame">
      <div className="preview">
        <div className="preview-bar">
          <div className="dots" aria-hidden>
            <i />
            <i />
            <i />
          </div>
          <div role="group" aria-label="Lecture preview">
            {tabs.map(({ title, icon: Icon }, i) => (
              <button key={title} onClick={() => setTab(i)} aria-pressed={tab === i}>
                <Icon size={18} />
                {title}
              </button>
            ))}
          </div>
        </div>
        <div key={tab} className="preview-body">
          <div>
            {tab === 0 ? (
              <>
                <h3>Cardiovascular System</h3>
                <p className="source">
                  <FileText size={16} /> Lecture 04 · Cardiac Anatomy.pdf
                </p>
                <h4>Chambers of the heart</h4>
                <ul>
                  {chambers.map(([name, desc]) => (
                    <li key={name}>
                      <b>{name}</b> — {desc}
                    </li>
                  ))}
                </ul>
                <button className="practice-link" onClick={() => setTab(1)}>
                  Test your knowledge <ArrowRight size={16} />
                </button>
              </>
            ) : tab === 1 ? (
              <Practice />
            ) : (
              <Cards />
            )}
          </div>
          <Image
            src="/heart.webp"
            alt="Anatomical illustration of the heart"
            width={300}
            height={328}
            unoptimized
          />
        </div>
      </div>
    </div>
  );
}
