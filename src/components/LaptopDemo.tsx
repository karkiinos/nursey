"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/*
 * Scripted product walkthrough for the landing page hero: a laptop showing the
 * real app layout while a cursor uploads a lecture, answers a SATA question,
 * checks it, then opens the study guide. Pure React + CSS, no video file.
 *
 * The screen is laid out at a fixed virtual size (WIDE, or COMPACT on phones) and scaled
 * to fit, so cursor targets land on the same spots at every screen width.
 */

const WIDE = { w: 1000, h: 600 };
// Phones get a narrower screen with a top tab bar instead of the sidebar, so text stays readable.
const COMPACT = { w: 460, h: 660 };

type Scene = "upload" | "quiz" | "guide";

const OPTIONS = [
  { text: "Apical pulse 52/min", correct: true },
  { text: "Serum potassium 3.2 mEq/L", correct: true },
  { text: "Reports yellow-green halos around lights", correct: true },
  { text: "Urine output 60 mL/hr", correct: false },
  { text: "Weight down 0.5 kg since yesterday", correct: false },
];

const PROGRESS = ["Reading 42 slides", "Writing your study guide", "Writing 20 NCLEX-style questions", "Making flashcards"];

const SCENES: { id: Scene; label: string; start: number }[] = [
  { id: "upload", label: "Upload a lecture", start: 0 },
  { id: "quiz", label: "Quiz from your slides", start: 5600 },
  { id: "guide", label: "Study guide", start: 14600 },
];
const LOOP_MS = 20000;

interface DemoState {
  scene: Scene;
  dropped: boolean;
  progress: number;
  selected: number[];
  revealed: boolean;
  target: string;
  clicking: boolean;
}

const INITIAL: DemoState = {
  scene: "upload",
  dropped: false,
  progress: 0,
  selected: [],
  revealed: false,
  target: "rest",
  clicking: false,
};

type Action = { at: number; patch: (s: DemoState) => Partial<DemoState> };

const move = (at: number, target: string): Action => ({ at, patch: () => ({ target, clicking: false }) });
const click = (at: number, extra: (s: DemoState) => Partial<DemoState> = () => ({})): Action[] => [
  { at, patch: (s) => ({ clicking: true, ...extra(s) }) },
  { at: at + 180, patch: () => ({ clicking: false }) },
];
const pick = (i: number) => (s: DemoState) => ({ selected: [...s.selected, i] });

const TIMELINE: Action[] = [
  // Upload
  { at: 0, patch: () => ({ ...INITIAL }) },
  move(500, "drop"),
  ...click(1300, () => ({ dropped: true })),
  { at: 1900, patch: () => ({ progress: 1 }) },
  { at: 2600, patch: () => ({ progress: 2 }) },
  { at: 3300, patch: () => ({ progress: 3 }) },
  { at: 4000, patch: () => ({ progress: 4 }) },
  move(4500, "nav-quiz"),
  ...click(5300),
  // Quiz
  { at: 5600, patch: () => ({ scene: "quiz", selected: [], revealed: false, target: "nav-quiz" }) },
  move(6200, "opt0"),
  ...click(6800, pick(0)),
  move(7300, "opt1"),
  ...click(7900, pick(1)),
  move(8400, "opt3"),
  ...click(9000, pick(3)),
  move(9600, "check"),
  ...click(10300, () => ({ revealed: true })),
  move(11000, "rationale"),
  move(13600, "nav-guide"),
  ...click(14300),
  // Study guide
  { at: 14600, patch: () => ({ scene: "guide", target: "nav-guide" }) },
  move(15400, "hold-row"),
  move(17600, "listen"),
  ...click(18400),
];

export default function LaptopDemo() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const targets = useRef<Record<string, HTMLElement | null>>({});
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [width, setWidth] = useState(0);
  const [state, setState] = useState<DemoState>(INITIAL);
  const [cursor, setCursor] = useState({ x: 820, y: 480 });
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);

  const reg = (name: string) => (el: HTMLElement | null) => {
    targets.current[name] = el;
  };

  // Fit the virtual stage to the container width.
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const runFrom = useCallback((offset: number) => {
    clear();
    // Rebuild the state at `offset` instantly, then schedule the rest.
    let s = { ...INITIAL };
    for (const a of TIMELINE) if (a.at < offset) s = { ...s, ...a.patch(s) };
    setState({ ...s, clicking: false });
    for (const a of TIMELINE) {
      if (a.at < offset) continue;
      timers.current.push(setTimeout(() => setState((prev) => ({ ...prev, ...a.patch(prev) })), a.at - offset));
    }
    timers.current.push(setTimeout(() => runFrom(0), LOOP_MS - offset));
  }, []);

  useEffect(() => {
    if (reduced) {
      clear();
      setState({ ...INITIAL, scene: "quiz", selected: [0, 1, 3], revealed: true, target: "none" });
      return;
    }
    if (visible) runFrom(0);
    else clear();
    return clear;
  }, [visible, reduced, runFrom]);

  // Move the cursor to the centre of the current target.
  useLayoutEffect(() => {
    const el = targets.current[state.target];
    const stage = stageRef.current;
    if (!el || !stage) return;
    const a = el.getBoundingClientRect();
    const b = stage.getBoundingClientRect();
    if (!b.width) return;
    const k = stage.offsetWidth / b.width;
    setCursor({ x: (a.left - b.left + a.width * 0.55) * k, y: (a.top - b.top + a.height * 0.6) * k });
  }, [state.target, state.scene, state.revealed, width]);

  const jump = (s: Scene) => {
    const scene = SCENES.find((x) => x.id === s)!;
    runFrom(scene.start);
  };

  const compact = width > 0 && width < 600;
  const stage = compact ? COMPACT : WIDE;
  const scale = width ? width / stage.w : 0;

  const navItems: { id: string; label: string; scene?: Scene }[] = [
    { id: "nav-docs", label: "Documents", scene: "upload" },
    { id: "nav-guide", label: "Study Guide", scene: "guide" },
    { id: "nav-quiz", label: "Quiz", scene: "quiz" },
    { id: "nav-cards", label: "Flashcards" },
    { id: "nav-ask", label: "Ask My Notes" },
    { id: "nav-review", label: "Exam Review" },
  ];

  return (
    <div className="mx-auto w-full max-w-[1040px]">
      {/* Laptop lid */}
      <div className="mx-[3%] rounded-t-[22px] border-[1.5px] border-b-0 border-ink bg-ink p-2.5 sm:p-3.5">
        <div ref={wrapRef} className="relative overflow-hidden rounded-[10px] bg-white" style={{ height: width ? stage.h * scale : undefined, aspectRatio: width ? undefined : "5 / 3" }}>
          <div
            ref={stageRef}
            className="absolute left-0 top-0 origin-top-left select-none"
            style={{ width: stage.w, height: stage.h, transform: `scale(${scale})`, visibility: width ? "visible" : "hidden" }}
            aria-hidden
          >
            {/* Browser bar */}
            <div className="flex h-9 items-center gap-2 border-b border-brand-100 bg-cream px-4">
              <span className="h-3 w-3 rounded-full bg-[#f6a3bf]" />
              <span className="h-3 w-3 rounded-full bg-[#ffe36e]" />
              <span className="h-3 w-3 rounded-full bg-[#a8e6cf]" />
              <span className="ml-4 rounded-full bg-white px-4 py-1 text-[12px] font-bold text-ink-mute">nursely · Cardiac Pharm</span>
            </div>

            <div className={compact ? "flex flex-col" : "flex"} style={{ height: stage.h - 36 }}>
              {compact ? (
                <div className="flex gap-2 border-b border-brand-100 bg-blush px-4 py-2.5">
                  {navItems.filter((n) => n.scene).map((n) => (
                    <div
                      key={n.id}
                      ref={reg(n.id)}
                      className={`rounded-full border-2 px-4 py-1.5 text-[15px] font-extrabold ${
                        n.scene === state.scene ? "border-brand-500 bg-white text-ink" : "border-transparent text-ink-soft"
                      }`}
                    >
                      {n.scene === "upload" ? "Upload" : n.scene === "guide" ? "Guide" : n.label}
                    </div>
                  ))}
                </div>
              ) : (
              <div className="w-[190px] shrink-0 border-r border-brand-100 bg-blush px-3 py-4">
                <div className="font-display px-2 text-[20px] font-bold text-ink">
                  Nursely<span className="text-brand-500">.</span>
                </div>
                <div className="mt-4 space-y-1">
                  {navItems.map((n) => {
                    const active = n.scene === state.scene;
                    return (
                      <div
                        key={n.id}
                        ref={reg(n.id)}
                        className={`rounded-xl px-3 py-2 text-[14px] font-bold transition-colors ${
                          active ? "border-[1.5px] border-line bg-white text-ink" : "border-2 border-transparent text-ink-soft"
                        }`}
                      >
                        {n.label}
                      </div>
                    );
                  })}
                </div>
                <div className="absolute bottom-4 left-3 w-[166px] rounded-xl bg-white px-3 py-2 text-[12px] font-bold text-ink-soft">
                  Exam in <span className="text-brand-600">4 days</span>
                </div>
              </div>
              )}

              {/* Main */}
              <div className="relative flex-1 overflow-hidden bg-white">
                {state.scene === "upload" && <UploadScene state={state} reg={reg} />}
                {state.scene === "quiz" && <QuizScene state={state} reg={reg} />}
                {state.scene === "guide" && <GuideScene reg={reg} />}
              </div>
            </div>

            {/* Cursor */}
            {!reduced && (
              <div
                className="pointer-events-none absolute left-0 top-0 z-20 transition-transform duration-[650ms] ease-[cubic-bezier(.45,.05,.25,1)]"
                style={{ transform: `translate(${cursor.x}px, ${cursor.y}px)` }}
              >
                <span
                  className={`absolute -left-3 -top-3 h-7 w-7 rounded-full bg-brand-400/40 transition-all duration-200 ${
                    state.clicking ? "scale-100 opacity-100" : "scale-0 opacity-0"
                  }`}
                />
                <svg width="22" height="28" viewBox="0 0 22 28" className={`drop-shadow transition-transform ${state.clicking ? "scale-90" : ""}`}>
                  <path d="M1 1 L1 22 L7 16.5 L11 26 L15 24.3 L11 15 L19 15 Z" fill="#3b2240" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
                </svg>
              </div>
            )}
          </div>
        </div>
      </div>
      {/* Laptop base */}
      <div className="relative h-4 rounded-b-[18px] border-[1.5px] border-t-0 border-line bg-brand-200 sm:h-5">
        <div className="mx-auto h-1.5 w-28 rounded-b-lg bg-ink/25" />
      </div>

      {/* Scene tabs */}
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {SCENES.map((s, i) => (
          <button
            key={s.id}
            type="button"
            onClick={() => jump(s.id)}
            className={`rounded-full border-[1.5px] border-line px-4 py-1.5 text-sm font-extrabold transition ${
              state.scene === s.id ? "bg-ink text-white" : "bg-white text-ink hover:bg-brand-50"
            }`}
          >
            {i + 1}. {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}

type Reg = (name: string) => (el: HTMLElement | null) => void;

function UploadScene({ state, reg }: { state: DemoState; reg: Reg }) {
  return (
    <div className="p-8">
      <h3 className="font-display text-[26px] font-bold text-ink">New lecture</h3>
      <p className="mt-1 text-[14px] font-semibold text-ink-soft">Slides, notes, or photos of the whiteboard.</p>
      <div
        ref={reg("drop")}
        className={`mt-6 grid h-[170px] place-items-center rounded-3xl border-[1.5px] border-dashed transition-colors ${
          state.dropped ? "border-mint-deep bg-mint/50" : "border-brand-300 bg-blush"
        }`}
      >
        {state.dropped ? (
          <div className="flex items-center gap-3 rounded-2xl border-[1.5px] border-line bg-white px-5 py-3 text-[15px] font-extrabold text-ink">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-500 text-[11px] font-black text-white">PDF</span>
            cardiac-pharm-week6.pdf
          </div>
        ) : (
          <div className="text-center">
            <div className="text-[17px] font-extrabold text-ink">Drop your lecture here</div>
            <div className="mt-1 text-[13px] font-semibold text-ink-mute">.pdf · .pptx · .docx · photos</div>
          </div>
        )}
      </div>
      <div className="mt-6 space-y-2.5">
        {PROGRESS.map((p, i) => {
          const done = state.progress > i;
          const active = state.progress === i && state.dropped;
          return (
            <div
              key={p}
              className={`flex items-center gap-3 text-[15px] font-bold transition-opacity ${done || active ? "opacity-100" : "opacity-30"}`}
            >
              <span
                className={`grid h-6 w-6 place-items-center rounded-full border-[1.5px] border-line text-[12px] font-black ${
                  done ? "bg-mint-deep text-white" : "bg-white"
                }`}
              >
                {done ? "✓" : ""}
              </span>
              <span className="text-ink">{p}</span>
              {active && <span className="h-1.5 w-24 overflow-hidden rounded-full bg-brand-100"><span className="block h-full w-1/2 animate-pulse rounded-full bg-brand-400" /></span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function QuizScene({ state, reg }: { state: DemoState; reg: Reg }) {
  const judged = OPTIONS.filter((o, i) => o.correct === state.selected.includes(i)).length;
  return (
    <div className="px-8 py-6">
      <div className="flex items-center justify-between text-[12px] font-extrabold uppercase tracking-wider text-ink-mute">
        <span>from: cardiac-pharm-week6.pdf</span>
        <span>Q 4 / 20 · Select all that apply</span>
      </div>
      <p className="mt-3 text-[19px] font-extrabold leading-snug text-ink">
        A client takes digoxin and furosemide for heart failure. Which findings should the nurse report to the provider?
      </p>
      <div className="mt-4 space-y-2">
        {OPTIONS.map((o, i) => {
          const sel = state.selected.includes(i);
          let tone = sel ? "border-brand-500 bg-brand-50" : "border-brand-100 bg-white";
          let label = "";
          if (state.revealed) {
            if (sel && o.correct) [tone, label] = ["border-mint-deep bg-mint/60", "CORRECT"];
            else if (sel && !o.correct) [tone, label] = ["border-[#d9534f] bg-[#fdecea]", "NOT THIS ONE"];
            else if (!sel && o.correct) [tone, label] = ["border-[#e0a100] bg-butter/60", "MISSED"];
          }
          return (
            <div
              key={o.text}
              ref={reg(`opt${i}`)}
              className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-2.5 text-[15px] font-bold text-ink transition-colors ${tone}`}
            >
              <span
                className={`grid h-5 w-5 shrink-0 place-items-center rounded-[6px] border-[1.5px] border-line text-[11px] font-black ${
                  sel ? "bg-ink text-white" : "bg-white"
                }`}
              >
                {sel ? "✓" : ""}
              </span>
              <span className="flex-1">{o.text}</span>
              {label && <span className="text-[11px] font-black tracking-wider text-ink">{label}</span>}
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex items-center gap-4">
        <span
          ref={reg("check")}
          className={`rounded-full border-[1.5px] border-line px-5 py-2 text-[14px] font-extrabold ${
            state.revealed ? "bg-white text-ink-mute" : "bg-brand-400 text-ink"
          }`}
        >
          Check my answers
        </span>
        {state.revealed && <span className="text-[15px] font-extrabold text-ink">{judged} of 5 judged correctly</span>}
      </div>
      <div
        ref={reg("rationale")}
        className={`mt-4 rounded-2xl bg-lilac px-4 py-3 text-[14px] leading-relaxed text-ink transition-opacity duration-300 ${
          state.revealed ? "opacity-100" : "opacity-0"
        }`}
      >
        <strong className="font-black">Why:</strong> a pulse under 60, low potassium and yellow-green halos all point to digoxin
        toxicity. 60 mL/hr of urine and a small weight loss are expected with furosemide.{" "}
        <span className="rounded-full bg-brand-200 px-2 py-0.5 text-[12px] font-black">Slide 14</span>
      </div>
    </div>
  );
}

function GuideScene({ reg }: { reg: Reg }) {
  const rows = [
    { drug: "Digoxin", hold: "Apical pulse < 60", watch: "Halos, nausea, low K⁺ raises toxicity risk" },
    { drug: "Furosemide", hold: "K⁺ < 3.5 or SBP < 90", watch: "Hypokalemia; push IV slowly (ototoxicity)" },
    { drug: "Spironolactone", hold: "K⁺ > 5.0", watch: "Hyperkalemia; no salt substitutes" },
  ];
  return (
    <div className="px-8 py-6">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-[24px] font-bold leading-tight text-ink">Heart Failure Meds · Week 6</h3>
        <span ref={reg("listen")} className="rounded-full border-[1.5px] border-line bg-white px-4 py-1.5 text-[13px] font-extrabold text-ink">
          🎧 Listen
        </span>
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-ink">
        This lecture covers the drugs used for <mark className="hl-mark">heart failure</mark> and the checks the nurse makes{" "}
        <mark className="hl-mark">before every dose</mark>. Know each hold parameter cold.
      </p>
      <div className="mt-4 overflow-hidden rounded-2xl border-[1.5px] border-line">
        <div className="grid grid-cols-[1fr_1.1fr_1.6fr] bg-ink px-4 py-2 text-[12px] font-black uppercase tracking-wider text-white">
          <span>Drug</span>
          <span>Hold if</span>
          <span>Watch for</span>
        </div>
        {rows.map((r, i) => (
          <div
            key={r.drug}
            ref={i === 0 ? reg("hold-row") : undefined}
            className={`grid grid-cols-[1fr_1.1fr_1.6fr] px-4 py-2.5 text-[14px] text-ink ${i % 2 ? "bg-blush" : "bg-white"}`}
          >
            <span className="font-extrabold">{r.drug}</span>
            <span className="font-bold text-brand-700">{r.hold}</span>
            <span>{r.watch}</span>
          </div>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-mint px-4 py-3 text-[14px] text-ink">
          <div className="font-black">Expected</div>
          Weight loss and more urine after a diuretic.
        </div>
        <div className="rounded-2xl bg-peach px-4 py-3 text-[14px] text-ink">
          <div className="font-black">Report now</div>
          Pulse under 60, vision changes, K⁺ out of range.
        </div>
      </div>
    </div>
  );
}
