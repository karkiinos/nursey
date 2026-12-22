"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Check, Flame, Timer, Volume2, VolumeX, X } from "lucide-react";
import { AnatomyDeck } from "./AnatomyViewer";
import StudyBear from "./StudyBear";
import UpgradeModal from "./UpgradeModal";
import type { Card, Mark } from "./anatomyScene";
import { DEMO, MIX_SIZE, SETS, around, covering, isAnswer, isClose, isMix, lessonOf, type StudySet } from "@/lib/anatomy";
import { PART, type Part } from "@/lib/anatomyParts";
import { FREE_VISUAL_MINUTES, useStudentProfile } from "@/lib/plans";
import { setShowWord, useShowWord } from "@/lib/showWord";
import { setSound, sounds, useSoundOn } from "@/lib/sound";
import { saveScore } from "@/lib/visual";
import { countSecond, finishCounting, minutesText, secondsLeft, useSecondsLeft } from "@/lib/visualTime";

export type Mode = "learn" | "type" | "find";
interface Step {
  id: string;
  /** guide = typed with the letters as hints, recall = typed from memory, find = tapped on the model. */
  kind: "guide" | "recall" | "find";
  /** Missed before, so it doesn't count again. */
  again?: boolean;
}

/** No key, tap or move for this long: she's away, so the free minutes stop counting. */
const AWAY_MS = 40_000;

function shuffle<T>(list: readonly T[]) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function plan(mode: Mode, ids: readonly string[]): Step[] {
  const test: Step[] = shuffle(ids).map((id) => ({ id, kind: mode === "find" ? "find" : "recall" }));
  return mode === "learn" ? [...ids.map((id) => ({ id, kind: "guide" as const })), ...test] : test;
}

/** The test, full screen: the model in the middle, the next one waiting, and the name in big letters. */
export default function AnatomyStage({ set, mode, onClose }: { set: StudySet; mode: Mode; onClose: () => void }) {
  const [tested, setTested] = useState<readonly string[]>(() => (isMix(set) ? shuffle(set.parts).slice(0, MIX_SIZE) : set.parts));
  const [steps, setSteps] = useState<Step[]>(() => plan(mode, tested));
  const [practice, setPractice] = useState(false);
  const [at, setAt] = useState(0);
  const [missed, setMissed] = useState<string[]>([]);
  const [result, setResult] = useState<"right" | "shown" | null>(null);
  const [wrongPick, setWrongPick] = useState<string | null>(null);
  const [nextReview, setNextReview] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const [wins, setWins] = useState(0);
  const [warmedUp, setWarmedUp] = useState(false);
  const [round, setRound] = useState(0);

  // Free: some minutes a day. The question she's on when time runs out can still be finished.
  const demo = set === DEMO;
  const { isPro, account } = useStudentProfile();
  const counted = !demo && account.loaded && !isPro;
  const left = useSecondsLeft();
  const question = `${round}-${at}`;
  const [lastOne, setLastOne] = useState("");
  const playing = at < steps.length;
  const timeUp = counted && playing && left <= 0 && lastOne !== question;
  const lastMove = useRef(0);
  useEffect(() => {
    if (!counted || !playing || timeUp) return;
    lastMove.current = Date.now();
    const moved = () => {
      lastMove.current = Date.now();
    };
    const events = ["keydown", "pointerdown", "pointermove"] as const;
    events.forEach((e) => addEventListener(e, moved));
    const timer = setInterval(() => {
      if (document.hidden || Date.now() - lastMove.current > AWAY_MS || secondsLeft() <= 0) return;
      setLastOne(question);
      countSecond();
    }, 1000);
    return () => {
      clearInterval(timer);
      events.forEach((e) => removeEventListener(e, moved));
    };
  }, [counted, playing, timeUp, question]);
  useEffect(() => {
    if (!counted) return;
    addEventListener("pagehide", finishCounting);
    return () => {
      removeEventListener("pagehide", finishCounting);
      finishCounting();
    };
  }, [counted]);

  // With the word in view it's practice, so that round isn't a test score.
  const showWord = useShowWord();
  const [peeked, setPeeked] = useState(false);
  const recalling = !timeUp && steps[at]?.kind === "recall";
  useEffect(() => {
    if (showWord && recalling) setPeeked(true);
  }, [showWord, recalling, round]);

  const step = steps[at] as Step | undefined;
  const part = step && PART.get(step.id)!;
  const pause = !warmedUp && !showWord && step?.kind === "recall" && steps[at - 1]?.kind === "guide";

  const start = (next: Mode, ids: readonly string[], practising = false) => {
    setTested(ids);
    setSteps(plan(next, ids));
    setPractice(practising);
    setPeeked(false);
    setMissed([]);
    setAt(0);
    setResult(null);
    setWrongPick(null);
    setNextReview(null);
    setStreak(0);
    setWarmedUp(false);
    setRound((n) => n + 1);
  };
  const right = () => {
    sounds.right();
    setResult("right");
    setStreak((n) => n + 1);
    setWins((n) => n + 1);
  };
  const miss = () => {
    if (!step) return;
    sounds.wrong();
    setResult("shown");
    setStreak(0);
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
    const timer = setTimeout(next, 1250);
    return () => clearTimeout(timer);
  }, [result, next]);

  // Save once, when the last answer is in. Practising only the missed ones doesn't change the score.
  const score = Math.round(((tested.length - missed.length) / tested.length) * 100);
  const saved = useRef<Step[] | null>(null);
  useEffect(() => {
    if (step || practice || peeked || demo || saved.current === steps) return;
    saved.current = steps;
    setNextReview(saveScore(set.id, score));
  }, [step, practice, peeked, demo, steps, score, set]);

  // The page behind stays put and out of reach. Esc leaves.
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const behind = [...document.body.children].filter((el) => el !== root.current && !el.hasAttribute("inert"));
    behind.forEach((el) => el.setAttribute("inert", ""));
    document.documentElement.classList.add("stage-open");
    // Esc inside the upgrade window only closes that window.
    const leave = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector("dialog[open]") && onClose();
    addEventListener("keydown", leave);
    return () => {
      behind.forEach((el) => el.removeAttribute("inert"));
      document.documentElement.classList.remove("stage-open");
      removeEventListener("keydown", leave);
    };
  }, [onClose]);

  const cards = useMemo<Card[]>(
    () =>
      steps.map((s, i) => {
        const home = isMix(set) ? lessonOf(s.id) : set;
        const p = PART.get(s.id)!;
        const current = i === at;
        const finding = s.kind === "find";
        const marks: Record<string, Mark> = {};
        // The side models of "find it" stay blank, or they would give the answer away.
        if (!finding || (current && result)) marks[s.id] = "target";
        if (current && wrongPick) marks[wrongPick] = "wrong";
        const hidden = finding ? covering(home, s.id) : [];
        return {
          look: {
            visible: [...new Set([...around(home), ...home.parts])].filter((id) => !hidden.includes(id)),
            // Muscles can lie behind ribs, so a tap goes through the bones.
            pick: finding && home.layer === "muscles" ? [...home.parts] : undefined,
            oneSide: home.oneSide,
            dim: !finding || (current && !!result),
            marks,
          },
          // When finding, start from the same place every time: flying to the answer would give it away.
          focus:
            finding && !(current && result)
              ? { fit: [...home.parts], view: PART.get(home.parts[0])!.view }
              : { id: s.id, view: p.view, zoom: home.zoom, pull: home.pull },
        };
      }),
    [steps, at, result, wrongPick, set],
  );

  const pick = (id: string) => {
    if (step?.kind !== "find" || result) return;
    if (id === step.id) return right();
    setWrongPick(id);
    miss();
  };

  const firstPass = steps.filter((s) => !s.again).length;
  return createPortal(
    <div ref={root} className="workspace stage" role="dialog" aria-modal="true" aria-label={`${set.title} test`}>
      <header className="stage-top">
        <button type="button" className="stage-close" onClick={onClose} aria-label="Leave the test">
          <X size={20} />
        </button>
        <strong>{set.title}</strong>
        {step && !timeUp && (
          <>
            <div className="lesson-bar" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={at}>
              <i style={{ width: `${((at + (result === "right" ? 1 : 0)) / steps.length) * 100}%` }} />
            </div>
            {streak > 1 && (
              <span key={streak} className="stage-streak">
                <Flame size={17} aria-hidden /> {streak}
                <span className="sr-only"> right in a row</span>
              </span>
            )}
            <span className="stage-count">{at < firstPass ? `${at + 1} of ${firstPass}` : "Missed ones"}</span>
            {counted && (
              <span className={`stage-left ${left <= 60 ? "low" : ""}`} title="Free practice left today">
                <Timer size={15} aria-hidden /> {left ? minutesText(left) : "Last one"}
                <span className="sr-only"> of free practice left today</span>
              </span>
            )}
          </>
        )}
        <SoundButton />
      </header>

      {timeUp ? (
        <TimeUp right={wins} onClose={onClose} />
      ) : step && part ? (
        <div className="stage-play">
          <div className={`stage-model ${step.kind}`}>
            <AnatomyDeck
              cards={cards}
              at={at}
              cheer={wins}
              onPick={pick}
              label={step.kind === "find" ? "3D model. Tap the part you are asked for." : "3D model with one part highlighted in green."}
            />
            {result === "right" && <Sparks key={wins} />}
          </div>
          {pause ? (
            <div className="lesson-ask stage-pause">
              <p className="lesson-word">Now from memory</p>
              <p className="lesson-fact">Just the dots this time, one for each letter. Same {tested.length}, mixed up.</p>
              <button type="button" autoFocus className="btn-pink mt-4 rounded-full px-8 text-sm font-bold" onClick={() => setWarmedUp(true)}>
                I&apos;m ready
              </button>
            </div>
          ) : step.kind === "find" ? (
            <div className="lesson-ask" aria-live="polite">
              <p className="lesson-hint">
                {result === "right" ? "That's it" : wrongPick ? `You tapped the ${PART.get(wrongPick)!.name}. Here is the right one.` : result ? "Here it is" : "Tap this on the model. Drag to turn it."}
              </p>
              <p key={at} className={`lesson-word rise ${result === "right" ? "right" : ""}`}>{part.name}</p>
              {result ? <Fact part={part} /> : <button type="button" className="lesson-skip" onClick={miss}>Show me</button>}
              {result === "shown" && <Continue onClick={next} />}
            </div>
          ) : (
            <TypeName key={at} part={part} guide={step.kind === "guide" || showWord} show={showWord} result={result} onRight={right} onMiss={miss} onNext={next} />
          )}
        </div>
      ) : (
        <Results
          set={set}
          peeked={peeked}
          onHidden={() => {
            setShowWord(false);
            start("type", tested);
          }}
          score={score}
          tested={tested}
          missed={missed}
          nextReview={nextReview}
          onPractice={() => start(mode === "find" ? "find" : "type", missed, true)}
          onAgain={() => start(mode === "find" ? "find" : "type", isMix(set) ? shuffle(set.parts).slice(0, MIX_SIZE) : set.parts)}
          onClose={onClose}
        />
      )}
    </div>,
    document.body,
  );
}

function SoundButton() {
  const on = useSoundOn();
  return (
    <button
      type="button"
      className="stage-close stage-sound"
      aria-label="Sounds"
      aria-pressed={on}
      title={on ? "Turn sounds off" : "Turn sounds on"}
      onClick={() => {
        setSound(!on);
        if (!on) sounds.key();
      }}
    >
      {on ? <Volume2 size={20} /> : <VolumeX size={20} />}
    </button>
  );
}

/** The free minutes for today are used up. */
function TimeUp({ right, onClose }: { right: number; onClose: () => void }) {
  const [upgrade, setUpgrade] = useState(false);
  useEffect(finishCounting, []);
  return (
    <div className="stage-timeup">
      <StudyBear className="stage-bear" />
      <h1 className="font-display text-3xl font-extrabold text-ink">That&apos;s your {FREE_VISUAL_MINUTES} free minutes for today</h1>
      <p className="mt-2 text-ink-soft">
        {right > 0 ? `You just got ${right} right. ` : ""}Come back tomorrow for {FREE_VISUAL_MINUTES} more, or keep going now with Pro. You can still explore the 3D body as much as you like.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        <button type="button" autoFocus className="btn-pink rounded-full px-7 text-sm font-bold" onClick={() => setUpgrade(true)}>Get unlimited practice</button>
        <button type="button" className="btn-soft rounded-full px-6 text-sm font-bold" onClick={onClose}>Done for today</button>
      </div>
      {upgrade && <UpgradeModal feature="visual_time" onClose={() => setUpgrade(false)} />}
    </div>
  );
}

/** Little stars that fly out of the model after a right answer. */
function Sparks() {
  return (
    <span className="stage-sparks" aria-hidden>
      {Array.from({ length: 14 }, (_, i) => (
        <i key={i} style={{ "--turn": `${(i / 14) * 360 + (i % 3) * 9}deg`, "--far": `${130 + (i % 4) * 34}px` } as React.CSSProperties} />
      ))}
    </span>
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

const CONFETTI = ["#2069ec", "#22b36b", "#ffc53d", "#f25c97", "#8f68dc"];

function Results({
  set,
  peeked,
  onHidden,
  score,
  tested,
  missed,
  nextReview,
  onPractice,
  onAgain,
  onClose,
}: {
  set: StudySet;
  /** The names were in view, so there is no score. */
  peeked: boolean;
  onHidden: () => void;
  score: number;
  tested: readonly string[];
  missed: string[];
  nextReview: number | null;
  onPractice: () => void;
  onAgain: () => void;
  onClose: () => void;
}) {
  const passed = !peeked && score >= 80;
  const demo = set === DEMO;
  const after = SETS[SETS.indexOf(set) + 1];
  return (
    <div className="stage-done">
      {passed && (
        <div className="stage-confetti" aria-hidden>
          {Array.from({ length: 46 }, (_, i) => (
            <i key={i} style={{ left: `${(i * 37) % 100}%`, background: CONFETTI[i % 5], animationDelay: `${(i % 12) * 0.09}s`, animationDuration: `${2.3 + (i % 5) * 0.35}s` }} />
          ))}
        </div>
      )}
      <div className="stage-sheet">
        <div className="stage-cheer">
          <div className="min-w-0">
            <p className="text-sm font-bold text-brand-700">{set.title}</p>
            <h1 className="font-display text-3xl font-extrabold text-ink">
              {peeked ? `You practiced all ${tested.length}. Ready to try without the word?` : score === 100 ? (tested.length === 1 ? "Got it from memory." : `You know all ${tested.length} from memory.`) : passed ? "Nice work. Almost all of them stuck." : "Good start. A second round will help it stick."}
            </h1>
            {!peeked && <dl className="lesson-numbers">
              <div><dt>First try</dt><dd>{score}%</dd></div>
              <div><dt>Right away</dt><dd>{tested.length - missed.length} of {tested.length}</dd></div>
              {nextReview !== null && <div><dt>Next review</dt><dd>{nextReview === 1 ? "Tomorrow" : `In ${nextReview} days`}</dd></div>}
            </dl>}
          </div>
          <StudyBear className="stage-bear" />
        </div>
        <div className="flex flex-wrap gap-2.5">
          {demo && <Link href="/signup" className="btn-pink inline-flex items-center rounded-full px-6 text-sm font-bold">Start free to learn the rest</Link>}
          {peeked && <button type="button" className={`${demo ? "btn-soft" : "btn-pink"} rounded-full px-6 text-sm font-bold`} onClick={onHidden}>Hide the word and test me</button>}
          {missed.length > 0 && !demo && !peeked && (
            <button type="button" className="btn-pink rounded-full px-6 text-sm font-bold" onClick={onPractice}>
              Practice the {missed.length} I missed
            </button>
          )}
          <button type="button" className={`${missed.length || demo || peeked ? "btn-soft" : "btn-pink"} rounded-full px-6 text-sm font-bold`} onClick={onAgain}>Go again</button>
          {after && !isMix(set) && <Link href={`/visual/${after.id}`} className="btn-soft inline-flex items-center rounded-full px-6 text-sm font-bold">Next: {after.title}</Link>}
          <button type="button" className="btn-soft rounded-full px-6 text-sm font-bold" onClick={onClose}>Done</button>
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
      </div>
    </div>
  );
}

const ROWS = [
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "delete"],
  ["tab", "q", "w", "e", "r", "t", "y", "u", "i", "o", "p", "["],
  ["caps", "a", "s", "d", "f", "g", "h", "j", "k", "l", "return"],
  ["shift", "z", "x", "c", "v", "b", "n", "m", ",", ".", "shift "],
  ["space"],
];
const KEY_NAMES: Record<string, string> = { Backspace: "delete", Enter: "return", " ": "space", Tab: "tab", CapsLock: "caps", Shift: "shift" };

function TypeName({
  part,
  guide,
  show,
  result,
  onRight,
  onMiss,
  onNext,
}: {
  part: Part;
  guide: boolean;
  /** The whole word stays in view to type over. */
  show: boolean;
  result: "right" | "shown" | null;
  onRight: () => void;
  onMiss: () => void;
  onNext: () => void;
}) {
  const [text, setText] = useState("");
  const [slip, setSlip] = useState("");
  const [pressed, setPressed] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const name = part.name;

  // preventScroll: on a phone the model must stay in view when the keyboard opens.
  useEffect(() => input.current?.focus({ preventScroll: true }), []);

  const change = (value: string) => {
    if (result) return;
    if (value.length > text.length) sounds.key();
    else if (value.length < text.length) sounds.erase();
    setSlip("");
    setText(value);
    if (isAnswer(part, value)) onRight();
  };
  const check = () => {
    if (!text.trim() || result) return;
    const nudge = guide ? "Not quite. Follow the letters." : isClose(part, text) && !slip ? "So close. Check your spelling." : "";
    if (nudge) {
      sounds.wrong();
      return setSlip(nudge);
    }
    onMiss();
  };
  const light = (key: string, on: boolean) => {
    const k = KEY_NAMES[key] ?? key.toLowerCase();
    setPressed((all) => (on ? [...all.filter((x) => x !== k), k] : all.filter((x) => x !== k)));
  };
  // The keys on screen work too.
  const tap = (key: string) => {
    if (key === "delete") change(text.slice(0, -1));
    else if (key === "space") change(text + " ");
    else if (key === "return") check();
    else if (key.length === 1) change(text + key);
  };

  // One dot for each letter left to type. While learning, the first letter shows too.
  const good = guide && name.toLowerCase().startsWith(text.toLowerCase());
  const word = result ? name : show ? text + name.slice(text.length) : text + name.slice(text.length).replace(/[a-z0-9]/gi, (c, i) => (guide && !text && i === 0 ? c : "•"));
  const sizes = name.split(" ").map((w) => w.replace(/[^a-z0-9]/gi, "").length);
  const typed = result ? word.length : text.length;
  const upNext = guide && good && !result ? name[text.length]?.toLowerCase() : undefined;
  let i = 0;
  return (
    <form
      className="lesson-ask"
      onSubmit={(e) => {
        e.preventDefault();
        check();
      }}
    >
      <p className="lesson-hint" aria-live="polite">
        {result === "right" ? "That's it" : result === "shown" ? (text ? `You typed "${text}". It's the:` : "It's the:") : slip || (guide ? (show ? "Type the word" : `Type the name: ${name}`) : `What is the green part called? ${sizes.join(" + ")} letters`)}
      </p>
      <label className="lesson-type">
        <span className="sr-only">Name of the green part</span>
        <span className={`lesson-word ${slip ? "shake" : ""} ${result === "right" || (guide && good && text) ? "right" : guide && !good ? "off" : ""}`} aria-hidden>
          {!typed && !result && <i className="caret" />}
          {word.split(/(?<=\s)/).map((chunk, c) => (
            <span key={c} className="chunk">
              {[...chunk].map((letter) => {
                const at = i++;
                return (
                  <span key={`${at}${letter}`} className={at < typed ? "letter" : "dots"}>
                    {letter === " " ? " " : letter}
                    {at === typed - 1 && !result && <i className="caret" />}
                  </span>
                );
              })}
            </span>
          ))}
        </span>
        <input
          ref={input}
          value={text}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => light(e.key, true)}
          onKeyUp={(e) => light(e.key, false)}
          onBlur={() => setPressed([])}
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
          <button type="button" role="switch" aria-checked={show} className="word-switch" onPointerDown={(e) => e.preventDefault()} onClick={() => setShowWord(!show)}>
            <i aria-hidden /> Show the word
          </button>
        </div>
      )}
      <div className="stage-keys" aria-hidden>
        {ROWS.map((row, r) => (
          <div key={r}>
            {row.map((k) => (
              <span
                key={k}
                className={`${k.length > 1 ? `wide ${k.trim()}` : ""} ${pressed.includes(k.trim()) ? "on" : ""} ${upNext === (k === "space" ? " " : k) ? "hint" : ""}`}
                onPointerDown={(e) => {
                  e.preventDefault(); // keeps the text box focused
                  light(k, true);
                  tap(k);
                }}
                onPointerUp={() => light(k, false)}
                onPointerLeave={() => light(k, false)}
              >
                {k === "space" ? "" : k.trim()}
              </span>
            ))}
          </div>
        ))}
      </div>
    </form>
  );
}
