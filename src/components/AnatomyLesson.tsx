"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, Keyboard, MousePointerClick, Sparkles } from "lucide-react";
import AnatomyViewer from "./AnatomyViewer";
import type { Focus, Mark } from "./anatomyScene";
import { around, covering, isAnswer, isClose, SETS, type StudySet } from "@/lib/anatomy";
import { PART, type Part } from "@/lib/anatomyParts";
import { saveScore } from "@/lib/visual";

type Mode = "learn" | "type" | "find";
/** guide = type it with the letters as hints, recall = type it from memory, find = tap it on the model */
type Step = { id: string; kind: "guide" | "recall" | "find"; again?: boolean };

function shuffle<T>(items: T[]) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export default function AnatomyLesson({ set, onRestart }: { set: StudySet; onRestart: () => void }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [steps, setSteps] = useState<Step[]>([]);
  const [at, setAt] = useState(0);
  const [missed, setMissed] = useState<string[]>([]);
  const [tested, setTested] = useState<string[]>([]);
  const [result, setResult] = useState<"right" | "shown" | null>(null);
  const [wrongPick, setWrongPick] = useState<string | null>(null);
  const [nextReview, setNextReview] = useState<number | null>(null);

  const step = steps[at] as Step | undefined;
  const part = step && PART.get(step.id)!;
  const finished = !!mode && !step;

  const start = (next: Mode, ids = set.parts) => {
    const test: Step[] = shuffle(ids).map((id) => ({ id, kind: next === "find" ? "find" : "recall" }));
    setSteps(next === "learn" ? [...ids.map((id) => ({ id, kind: "guide" as const })), ...test] : test);
    setTested(ids);
    setMissed([]);
    setAt(0);
    setResult(null);
    setWrongPick(null);
    setNextReview(null);
    setMode(next);
  };

  const miss = () => {
    if (!step) return;
    setResult("shown");
    if (step.kind === "guide") return;
    setMissed((m) => (m.includes(step.id) ? m : [...m, step.id]));
    // It comes back at the end until she gets it.
    setSteps((s) => [...s, { ...step, again: true }]);
  };

  const next = useCallback(() => {
    setResult(null);
    setWrongPick(null);
    setAt((n) => n + 1);
  }, []);

  // A right answer moves on by itself.
  useEffect(() => {
    if (result !== "right") return;
    const timer = setTimeout(next, step?.kind === "guide" ? 1500 : 1100);
    return () => clearTimeout(timer);
  }, [result, next, step?.kind]);

  // Save once, when the last answer is in. Practising only the missed ones doesn't change the score.
  const saved = useRef(false);
  const score = tested.length ? Math.round(((tested.length - missed.length) / tested.length) * 100) : 0;
  useEffect(() => {
    if (!finished || saved.current || tested.length !== set.parts.length) return;
    saved.current = true;
    setNextReview(saveScore(set.id, score));
  }, [finished, score, set, tested.length]);

  const look = useMemo(() => {
    const scenery = around(set);
    const finding = step?.kind === "find";
    const marks: Record<string, Mark> = {};
    if (step && (!finding || result)) marks[step.id] = "target";
    if (wrongPick) marks[wrongPick] = "wrong";
    const hidden = finding ? covering(set, step.id) : [];
    return {
      visible: [...new Set([...scenery, ...set.parts])].filter((id) => !hidden.includes(id)),
      // Muscles can lie behind ribs, so a tap goes through the bones.
      pick: finding && set.layer === "muscles" ? set.parts : undefined,
      oneSide: set.oneSide,
      dim: !!step && (!finding || !!result),
      marks,
    };
  }, [set, step, result, wrongPick]);

  const focus = useMemo<Focus>(() => {
    const id = step?.id ?? set.parts[0];
    const p = PART.get(id)!;
    // When finding, start from the same place every time: flying to the answer would give it away.
    if (step?.kind === "find" && !result) return { fit: set.parts, view: PART.get(set.parts[0])!.view };
    return step ? { id, view: p.view, zoom: set.zoom, pull: set.pull } : { fit: set.parts, view: p.view };
  }, [set, step, result]);

  const pick = (id: string) => {
    if (step?.kind !== "find" || result) return;
    if (id === step.id) return setResult("right");
    setWrongPick(id);
    miss();
  };

  if (finished) {
    const passed = score >= 80;
    return (
      <section className="card-cute lesson-done">
        <p className="text-sm font-bold text-brand-700">{set.title}</p>
        <h1 className="font-display text-3xl font-extrabold text-ink">
          {score === 100 ? (tested.length === 1 ? "Got it from memory." : `You know all ${tested.length} from memory.`) : passed ? "Nice work. Almost all of them stuck." : "Good start. A second round will help it stick."}
        </h1>
        <dl className="lesson-numbers">
          <div><dt>First try</dt><dd>{score}%</dd></div>
          <div><dt>Right away</dt><dd>{tested.length - missed.length} of {tested.length}</dd></div>
          {nextReview !== null && <div><dt>Next review</dt><dd>{nextReview === 1 ? "Tomorrow" : `In ${nextReview} days`}</dd></div>}
        </dl>
        <div className="flex flex-wrap gap-2.5">
          {missed.length > 0 && (
            <button type="button" className="btn-pink rounded-full px-6 text-sm font-bold" onClick={() => start(mode === "find" ? "find" : "type", missed)}>
              Practice the {missed.length} I missed
            </button>
          )}
          <button type="button" className={`${missed.length ? "btn-soft" : "btn-pink"} rounded-full px-6 text-sm font-bold`} onClick={onRestart}>Go again</button>
          <NextSet set={set} />
        </div>
        <h2 className="font-display mt-9 text-xl font-extrabold text-ink">What to remember</h2>
        <ul className="lesson-recap">
          {tested.map((id) => {
            const p = PART.get(id)!;
            return (
              <li key={id} className={missed.includes(id) ? "missed" : ""}>
                <strong className="first-letter:uppercase">{p.name}</strong>
                {missed.includes(id) && <em>Missed</em>}
                <span>{p.what}</span>
                <span className="why">{p.why}</span>
              </li>
            );
          })}
        </ul>
      </section>
    );
  }

  const firstPass = steps.filter((s) => !s.again).length;
  return (
    <section className="card-cute lesson">
      <div className="lesson-top">
        <h1 className="font-display text-lg font-extrabold text-ink">{set.title}</h1>
        {mode && (
          <>
            <div className="lesson-bar" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={at}>
              <i style={{ width: `${(at / steps.length) * 100}%` }} />
            </div>
            <span className="text-sm font-bold text-ink-soft">{at < firstPass ? `${at + 1} of ${firstPass}` : "Missed ones"}</span>
          </>
        )}
      </div>
      <AnatomyViewer
        look={look}
        focus={focus}
        onPick={pick}
        label={!step ? `3D model: ${set.title}` : step.kind === "find" ? "3D model. Tap the part you are asked for." : "3D model with one part highlighted in green."}
      />

      {!step || !part ? (
        <div className="lesson-start">
          <p className="text-ink-soft">{set.about}. {set.parts.length} to learn.</p>
          <div className="lesson-modes">
            <button type="button" onClick={() => start("learn")}>
              <Sparkles aria-hidden />
              <strong>Learn it</strong>
              <small>Type each name with hints, then again from memory</small>
            </button>
            <button type="button" onClick={() => start("type")}>
              <Keyboard aria-hidden />
              <strong>Test: type it</strong>
              <small>A part lights up. Type its name from memory</small>
            </button>
            <button type="button" onClick={() => start("find")}>
              <MousePointerClick aria-hidden />
              <strong>Test: find it</strong>
              <small>You get the name. Tap it on the 3D model</small>
            </button>
          </div>
        </div>
      ) : step.kind === "find" ? (
        <div className="lesson-ask" aria-live="polite">
          <p className="lesson-hint">{result === "right" ? "That's it" : wrongPick ? `You tapped the ${PART.get(wrongPick)!.name}. Here is the right one.` : result ? "Here it is" : "Tap this on the model. Drag to turn it."}</p>
          <p className={`lesson-word ${result === "right" ? "right" : ""}`}>{part.name}</p>
          {result ? <Fact part={part} /> : <button type="button" className="lesson-skip" onClick={miss}>Show me</button>}
          {result === "shown" && <Continue onClick={next} />}
        </div>
      ) : (
        <TypeName key={at} part={part} guide={step.kind === "guide"} result={result} onRight={() => setResult("right")} onMiss={miss} onNext={next} />
      )}
    </section>
  );
}

function Fact({ part }: { part: Part }) {
  return (
    <p className="lesson-fact">
      {part.what} <span>{part.why}</span>
    </p>
  );
}

function Continue({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" autoFocus className="btn-pink mt-4 rounded-full px-7 text-sm font-bold" onClick={onClick}>
      Got it, next
    </button>
  );
}

function NextSet({ set }: { set: StudySet }) {
  const after = SETS[SETS.indexOf(set) + 1];
  if (!after) return null;
  return <Link href={`/visual/${after.id}`} className="btn-soft inline-flex items-center rounded-full px-6 text-sm font-bold">Next: {after.title}</Link>;
}

const KEYS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

function TypeName({
  part,
  guide,
  result,
  onRight,
  onMiss,
  onNext,
}: {
  part: Part;
  guide: boolean;
  result: "right" | "shown" | null;
  onRight: () => void;
  onMiss: () => void;
  onNext: () => void;
}) {
  const [text, setText] = useState("");
  const [slip, setSlip] = useState("");
  const [pressed, setPressed] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const name = part.name;

  // preventScroll: on a phone the model must stay in view when the keyboard opens.
  useEffect(() => input.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    if (!pressed) return;
    const timer = setTimeout(() => setPressed(""), 160);
    return () => clearTimeout(timer);
  }, [pressed, text]);

  const change = (value: string) => {
    if (result) return;
    setSlip("");
    setText(value);
    setPressed(value.length > text.length ? value.slice(-1).toLowerCase() : "");
    if (isAnswer(part, value)) onRight();
  };
  const check = () => {
    if (!text.trim() || result) return;
    if (guide) return setSlip("Not quite. Follow the letters.");
    if (isClose(part, text) && !slip) return setSlip("So close. Check your spelling.");
    onMiss();
  };

  // Hints show the first letter and one dot for each letter left.
  const good = guide && name.toLowerCase().startsWith(text.toLowerCase());
  const rest = guide && !result ? name.slice(text.length).replace(/[^\s]/g, "•") : "";
  return (
    <form
      className="lesson-ask"
      onSubmit={(e) => {
        e.preventDefault();
        check();
      }}
    >
      <p className="lesson-hint" aria-live="polite">
        {result === "right" ? "That's it" : result === "shown" ? (text ? `You typed "${text}". It's the:` : "It's the:") : slip || (guide ? `Type the name: ${name}` : "What is the green part called?")}
      </p>
      <label className="lesson-type">
        <span className="sr-only">Name of the green part</span>
        <span className={`lesson-word ${result === "right" || (guide && good && text) ? "right" : guide && !good ? "off" : ""}`} aria-hidden>
          {result ? name : text}
          {!result && <i className="caret" />}
          {rest && <span className="dots">{text ? rest : name[0] + rest.slice(1)}</span>}
        </span>
        <input
          ref={input}
          value={text}
          onChange={(e) => change(e.target.value)}
          onSelect={(e) => {
            // The caret we draw is always at the end, so keep the real one there too.
            const el = e.currentTarget;
            if (el.selectionStart !== el.value.length && el.selectionStart === el.selectionEnd) el.setSelectionRange(el.value.length, el.value.length);
          }}
          readOnly={!!result}
          maxLength={48}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="go"
        />
      </label>
      {result || guide ? <Fact part={part} /> : null}
      {result === "shown" && <Continue onClick={onNext} />}
      {!result && (
        <div className="lesson-actions">
          {!guide && (
            <button type="submit" disabled={!text.trim()} className="btn-pink inline-flex items-center gap-1.5 rounded-full px-6 text-sm font-bold disabled:opacity-50">
              <Check size={16} aria-hidden /> Check
            </button>
          )}
          <button type="button" className="lesson-skip" onClick={guide ? onNext : onMiss}>{guide ? "Skip" : "I don't know"}</button>
        </div>
      )}
      {!result && (
        <div className="lesson-keys" aria-hidden>
          {KEYS.map((row) => (
            <div key={row}>
              {[...row].map((k) => (
                <span key={k} className={pressed === k ? "on" : ""}>{k}</span>
              ))}
            </div>
          ))}
        </div>
      )}
    </form>
  );
}
