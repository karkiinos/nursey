"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Lecture } from "@/lib/db";
import { buildGuide, isWritingFullGuide, writeFullGuide } from "@/lib/client";
import { useStudentProfile } from "@/lib/plans";
import { Cited, Md } from "./Source";
import { EstimatedProgress } from "./Progress";
import UpgradeModal from "./UpgradeModal";

type Para = { id: string; heading?: string; text: string; node: React.ReactNode };

const SECTION_ICONS: Record<string, string> = {
  "Clinical big picture": "🎀",
  "Expected vs. report immediately": "⚖️",
  "Compare & contrast": "📊",
  "High-yield exam points": "✨",
  "Nursing process & bedside care": "🩺",
  Medications: "💊",
  "Labs & clinical thresholds": "🧪",
  "Core definitions": "📖",
  "Priorities & red flags": "🚩",
  "How your professor will test this": "🎯",
  "Memory hooks": "💡",
};

export default function GuideView({ lecture }: { lecture: Lecture }) {
  const [mode, setMode] = useState<"quick" | "full">("quick");
  return (
    <div className="space-y-5">
      <div className="card-cute flex gap-1.5 rounded-full p-1.5" role="tablist" aria-label="Study guide length">
        {(
          [
            ["quick", "⚡ Quick review", "high-yield cram sheet"],
            ["full", "📚 Full guide", "every slide, explained"],
          ] as const
        ).map(([k, label, sub]) => (
          <button
            key={k}
            role="tab"
            aria-selected={mode === k}
            onClick={() => setMode(k)}
            className={`flex-1 rounded-full border-[2.5px] px-3 py-2 text-center transition ${
              mode === k ? "border-ink bg-brand-300 shadow-[0_3px_0_0_var(--color-ink)]" : "border-transparent hover:bg-brand-50"
            }`}
          >
            <span className="block font-display text-[15px] font-semibold text-ink">{label}</span>
            <span className="block text-[11px] font-bold text-ink-soft">{sub}</span>
          </button>
        ))}
      </div>
      {mode === "quick" ? <QuickGuide lecture={lecture} /> : <FullGuide lecture={lecture} />}
    </div>
  );
}

/** The long-form guide: every slide explained, written on demand and streamed in. */
function FullGuide({ lecture }: { lecture: Lecture }) {
  const status = lecture.fullGuideStatus;
  const text = lecture.fullGuide || "";
  const writing = status === "writing";
  // Resume if the page was refreshed mid-write (the job lives in this tab only).
  useEffect(() => {
    if (writing && !isWritingFullGuide(lecture.id)) void writeFullGuide(lecture.id);
  }, [writing, lecture.id]);

  if (!text && !writing) {
    return (
      <div className="card-cute pastel-lav rounded-[1.75rem] p-6 text-center sm:p-8">
        <div className="text-4xl">📚</div>
        <h2 className="mt-2 text-2xl text-ink">Your full study guide</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">
          Every slide in order, explained in plain language, with nursing focus, exam tips, tables and a self-check at the end. Takes about 2–3 minutes; it writes
          itself on screen as you watch.
        </p>
        {status === "error" && <p className="mx-auto mt-3 max-w-md rounded-2xl bg-peach px-4 py-2 text-sm text-ink">{lecture.fullGuideError}</p>}
        <button onClick={() => void writeFullGuide(lecture.id)} className="btn-pink mt-5 rounded-full px-6 py-3 text-sm">
          {status === "error" ? "Try again" : "Write my full study guide ✨"}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {writing && (
        <div className="card-cute pastel-butter rounded-[1.5rem] p-4 sm:p-5">
          <EstimatedProgress
            compact
            startedAt={lecture.fullGuideStartedAt || Date.now()}
            estimateMs={150000}
            messages={["Writing your full study guide…", "Going slide by slide…", "Explaining each point…", "Adding nursing focus and exam tips…", "Building tables…"]}
          />
        </div>
      )}
      {status === "error" && (
        <div className="card-cute pastel-peach flex flex-wrap items-center gap-3 rounded-[1.5rem] p-4 text-sm text-ink">
          <span className="flex-1">The guide stopped partway: {lecture.fullGuideError}</span>
          <button onClick={() => void writeFullGuide(lecture.id)} className="btn-pink rounded-full px-4 py-2 text-xs">
            Try again
          </button>
        </div>
      )}
      <article className={`card-cute rounded-[1.75rem] p-5 sm:p-8 ${writing ? "writing-caret" : ""}`}>
        <Md lectureId={lecture.id}>{text}</Md>
      </article>
      {status === "done" && (
        <div className="text-center">
          <button
            onClick={() => {
              if (confirm("Rewrite the full study guide from scratch?")) void writeFullGuide(lecture.id);
            }}
            className="text-xs font-bold text-ink-mute underline hover:text-ink"
          >
            Rewrite full guide
          </button>
        </div>
      )}
    </div>
  );
}

function QuickGuide({ lecture }: { lecture: Lecture }) {
  const g = lecture.guide;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const L = lecture.id;

  const sections = useMemo(() => {
    if (!g) return [];
    const s: { title: string; paras: Para[]; unbulleted?: boolean }[] = [];
    const add = (title: string, paras: Para[], unbulleted = false) =>
      paras.length && s.push({ title, paras, unbulleted });
    const p = (id: string, text: string, node?: React.ReactNode): Para => ({
      id,
      text,
      node: node ?? <Cited text={text} lectureId={L} />,
    });

    // 1. Clinical Big Picture + 3-box Bedside Snapshot
    const overviewParas: Para[] = [
      p(
        "ov",
        g.overview,
        <p className="text-[15px] leading-relaxed font-semibold text-ink">
          <Cited text={g.overview} lectureId={L} />
        </p>,
      ),
    ];
    if (g.at_a_glance) {
      overviewParas.push(
        p(
          "aag",
          `The why: ${g.at_a_glance.core_mechanism}. Do not miss this: ${g.at_a_glance.biggest_killer}. Number one bedside rule: ${g.at_a_glance.top_nursing_rule}.`,
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="tile tile-lilac border-2 border-ink/15">
              <div className="text-[11px] font-black uppercase tracking-[0.12em] text-ink-soft">🧠 The “Why”</div>
              <p className="mt-1.5 text-sm leading-snug font-semibold text-ink">
                <Cited text={g.at_a_glance.core_mechanism} lectureId={L} />
              </p>
            </div>
            <div className="tile tile-peach border-2 border-ink/15">
              <div className="text-[11px] font-black uppercase tracking-[0.12em] text-brand-700">🚨 Don&apos;t miss this</div>
              <p className="mt-1.5 text-sm leading-snug font-semibold text-ink">
                <Cited text={g.at_a_glance.biggest_killer} lectureId={L} />
              </p>
            </div>
            <div className="tile tile-butter border-2 border-ink/15">
              <div className="text-[11px] font-black uppercase tracking-[0.12em] text-ink-soft">🩺 #1 Bedside rule</div>
              <p className="mt-1.5 text-sm leading-snug font-semibold text-ink">
                <Cited text={g.at_a_glance.top_nursing_rule} lectureId={L} />
              </p>
            </div>
          </div>,
        ),
      );
    }
    add("Clinical big picture", overviewParas, true);

    // 2. Expected vs. Unexpected (Report Immediately)
    if (g.expected_vs_unexpected && g.expected_vs_unexpected.length > 0) {
      const expected = g.expected_vs_unexpected.filter((x) => x.status === "expected");
      const unexpected = g.expected_vs_unexpected.filter((x) => x.status === "unexpected");
      const spoken = g.expected_vs_unexpected
        .map((x) => `${x.status === "expected" ? "Expected" : "Report immediately"}: ${x.finding}. ${x.why_or_action}`)
        .join(" ");
      add(
        "Expected vs. report immediately",
        [
          p(
            "evu",
            spoken,
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl border-2 border-ink/15 bg-mint/65 p-4">
                <div className="text-xs font-black uppercase tracking-[0.12em] text-mint-deep">
                  ✓ Expected (don&apos;t panic / don&apos;t hold)
                </div>
                <ul className="mt-2.5 space-y-2.5 text-sm">
                  {expected.map((x, i) => (
                    <li key={i} className="rounded-xl bg-white/80 px-3 py-2">
                      <div className="font-extrabold text-ink">
                        <Cited text={x.finding} lectureId={L} /> <Src s={x.source} L={L} />
                      </div>
                      <div className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                        <Cited text={x.why_or_action} lectureId={L} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl border-2 border-ink/15 bg-peach/75 p-4">
                <div className="text-xs font-black uppercase tracking-[0.12em] text-brand-700">
                  🚨 Unexpected (hold / act / report)
                </div>
                <ul className="mt-2.5 space-y-2.5 text-sm">
                  {unexpected.map((x, i) => (
                    <li key={i} className="rounded-xl bg-white/85 px-3 py-2">
                      <div className="font-extrabold text-ink">
                        <Cited text={x.finding} lectureId={L} /> <Src s={x.source} L={L} />
                      </div>
                      <div className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                        <Cited text={x.why_or_action} lectureId={L} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>,
          ),
        ],
        true,
      );
    }

    // 3. Compare & Contrast Matrix
    if (g.compare_table && g.compare_table.columns.length > 0 && g.compare_table.rows.length > 0) {
      const spoken = `${g.compare_table.title}. ` + g.compare_table.rows.map((r) => r.join(", ")).join(". ");
      add(
        "Compare & contrast",
        [
          p(
            "cmp",
            spoken,
            <div>
              {g.compare_table.title && (
                <div className="mb-2.5 text-sm font-extrabold text-ink-soft">{g.compare_table.title}</div>
              )}
              <div className="overflow-x-auto rounded-2xl border-2 border-ink">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="bg-lilac text-ink">
                      {g.compare_table.columns.map((col, i) => (
                        <th key={i} className="border-b-2 border-ink px-3.5 py-2.5 font-extrabold">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {g.compare_table.rows.map((row, rIdx) => (
                      <tr key={rIdx} className={rIdx % 2 === 1 ? "bg-blush/70" : "bg-white"}>
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`border-b border-brand-100 px-3.5 py-2.5 align-top leading-snug ${
                              cIdx === 0 ? "font-extrabold text-ink" : "text-ink"
                            }`}
                          >
                            <Cited text={cell} lectureId={L} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>,
          ),
        ],
        true,
      );
    }

    // 4. Priorities & Red Flags (elevated right after Compare so safety is front and center)
    add(
      "Priorities & red flags",
      g.priorities_safety.map((x, i) =>
        p(
          `ps${i}`,
          x.point,
          <div className="tile tile-peach flex items-start gap-2.5 text-sm font-semibold text-ink">
            <span className="shrink-0">🚩</span>
            <span>
              <Cited text={x.point} lectureId={L} /> <Src s={x.source} L={L} />
            </span>
          </div>,
        ),
      ),
      true,
    );

    // 5. Medications
    add(
      "Medications",
      g.medications.map((m, i) =>
        p(
          `md${i}`,
          `${m.name}, ${m.drug_class}. Action: ${m.action}. Used for: ${m.indications}. Adverse effects: ${m.adverse_effects}. Nursing considerations: ${m.nursing_considerations}. Teaching: ${m.client_teaching}.`,
          <div className="rounded-2xl border-2 border-brand-200 bg-blush/65 p-4">
            <div className="flex flex-wrap items-center gap-2 font-extrabold text-ink">
              <span>💊 {m.name}</span>
              <span className="rounded-full bg-lilac px-2.5 py-0.5 text-xs font-extrabold text-ink">{m.drug_class}</span>
              <Src s={m.source} L={L} />
            </div>
            <dl className="mt-2.5 grid gap-x-3 gap-y-1.5 text-sm sm:grid-cols-[9.5rem_1fr]">
              <dt className="font-extrabold text-ink-soft">Action</dt>
              <dd><Cited text={m.action} lectureId={L} /></dd>
              <dt className="font-extrabold text-ink-soft">Used for</dt>
              <dd><Cited text={m.indications} lectureId={L} /></dd>
              <dt className="font-extrabold text-brand-700">Adverse / report</dt>
              <dd><Cited text={m.adverse_effects} lectureId={L} /></dd>
              <dt className="font-extrabold text-ink">Nursing care</dt>
              <dd><Cited text={m.nursing_considerations} lectureId={L} /></dd>
              <dt className="font-extrabold text-lavender-700">Client teaching</dt>
              <dd><Cited text={m.client_teaching} lectureId={L} /></dd>
            </dl>
          </div>,
        ),
      ),
      true,
    );

    // 6. Labs & Clinical Thresholds
    add(
      "Labs & clinical thresholds",
      g.labs_values.map((l, i) =>
        p(
          `lb${i}`,
          `${l.test}: ${l.value}. ${l.significance}`,
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-2xl bg-blush/60 px-3.5 py-2.5 text-sm">
            <strong className="font-extrabold text-ink">{l.test}:</strong>
            <span className="rounded-full border border-ink/20 bg-butter px-2.5 py-0.5 text-xs font-black text-ink">
              {l.value}
            </span>
            <span className="text-ink-soft">
              — <Cited text={l.significance} lectureId={L} /> <Src s={l.source} L={L} />
            </span>
          </div>,
        ),
      ),
      true,
    );

    // 7. How Your Professor Will Test This (NCLEX-style focus)
    add(
      "How your professor will test this",
      g.nclex_focus.map((f, i) =>
        p(
          `nx${i}`,
          `${f.focus}. ${f.why}`,
          <div className="tile tile-lilac text-sm">
            <div className="font-extrabold text-ink">
              🎯 {f.focus} <Src s={f.source} L={L} />
            </div>
            <p className="mt-1 leading-relaxed text-ink-soft">
              <Cited text={f.why} lectureId={L} />
            </p>
          </div>,
        ),
      ),
      true,
    );

    // 8. High-Yield Exam Points
    add(
      "High-yield exam points",
      g.key_points.map((k, i) =>
        p(
          `kp${i}`,
          k.point,
          <>
            <Cited text={k.point} lectureId={L} /> <Src s={k.source} L={L} />
          </>,
        ),
      ),
    );

    // 9. Nursing Process & Bedside Care
    add(
      "Nursing process & bedside care",
      g.nursing_concepts.map((c, i) =>
        p(
          `nc${i}`,
          `${c.concept}. ${c.explanation}`,
          <>
            <strong className="font-extrabold text-ink">{c.concept}.</strong>{" "}
            <Cited text={c.explanation} lectureId={L} /> <Src s={c.source} L={L} />
          </>,
        ),
      ),
    );

    // 10. Core Definitions
    add(
      "Core definitions",
      g.core_definitions.map((d, i) =>
        p(
          `df${i}`,
          `${d.term}: ${d.definition}`,
          <>
            <strong className="font-extrabold text-ink">{d.term}:</strong>{" "}
            <Cited text={d.definition} lectureId={L} /> <Src s={d.source} L={L} />
          </>,
        ),
      ),
    );

    // 11. Memory Hooks
    add(
      "Memory hooks",
      g.memory_tips.map((t, i) =>
        p(
          `mt${i}`,
          t,
          <div className="tile tile-butter text-sm font-bold text-ink">
            💡 <Cited text={t} lectureId={L} />
          </div>,
        ),
      ),
      true,
    );

    return s;
  }, [g, L]);

  const regen = async () => {
    setBusy(true);
    setErr("");
    try {
      await buildGuide(lecture.id);
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };

  if (!g) {
    return (
      <div className="card-cute rounded-3xl p-6 text-center">
        <p className="text-ink-soft">No study guide yet.</p>
        {busy ? (
          <div className="mx-auto mt-4 max-w-md">
            <GuideProgress />
          </div>
        ) : (
          <button onClick={regen} className="btn-pink mt-3 rounded-full px-5 py-2.5 text-sm font-extrabold">
            Write nursing study guide ✨
          </button>
        )}
        {err && <p className="mt-2 text-sm text-rose-600">{err}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Listen sections={sections} />
      {sections.map((s, i) => (
        <section key={s.title} className={`card-cute rounded-[1.75rem] p-5 sm:p-7 ${SECTION_FIELDS[i % SECTION_FIELDS.length]}`}>
          <h2 className="mb-4 flex items-center gap-2.5 text-xl text-ink">
            <span className="icon-bubble text-base">{SECTION_ICONS[s.title] || "💗"}</span>
            <span>{s.title}</span>
          </h2>
          <ul className={`space-y-2.5 ${s.unbulleted ? "" : "list-disc pl-5 marker:text-brand-500"}`}>
            {s.paras.map((p) => (
              <li key={p.id} id={`para-${p.id}`} className="px-0.5 leading-relaxed text-ink">
                {p.node}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div className="text-center">
        {busy ? (
          <div className="card-cute pastel-butter mx-auto max-w-md rounded-[1.5rem] p-4">
            <GuideProgress />
          </div>
        ) : (
          <button onClick={regen} className="text-xs font-bold text-ink-mute underline hover:text-ink">
            Rewrite study guide
          </button>
        )}
        {err && <p className="mt-2 text-sm text-rose-600">{err}</p>}
      </div>
    </div>
  );
}

// Colour-blocked section fields, cycling like the bands in the Nursely brief.
const SECTION_FIELDS = ["bg-white", "pastel-lav", "pastel-peach", "pastel-mint", "pastel-rose", "pastel-sky"];

function GuideProgress() {
  const [startedAt] = useState(() => Date.now());
  return (
    <EstimatedProgress
      compact
      startedAt={startedAt}
      estimateMs={70000}
      messages={["Pulling out the high-yield facts…", "Building expected vs. red-flag findings…", "Writing memory hooks…", "Checking every point against your slides…"]}
    />
  );
}

function Src({ s, L }: { s: string; L: string }) {
  if (!s) return null;
  return (
    <span className="ml-1 inline-flex items-center whitespace-nowrap text-xs text-ink-mute">
      <Cited text={s} lectureId={L} />
    </span>
  );
}

/** Reads the guide aloud with the device's built-in voices, highlighting each paragraph. */
function Listen({ sections }: { sections: { title: string; paras: Para[] }[] }) {
  const { isPro } = useStudentProfile();
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voice, setVoice] = useState("");
  const [rate, setRate] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const idx = useRef(0);
  const flat = useMemo(
    () => sections.flatMap((s) => s.paras.map((p, i) => ({ ...p, say: (i === 0 ? s.title + ". " : "") + p.text }))),
    [sections],
  );

  useEffect(() => {
    if (typeof speechSynthesis === "undefined") return;
    const load = () => {
      const v = speechSynthesis.getVoices().filter((x) => x.lang.startsWith("en"));
      setVoices(v);
      if (!voice && v.length) setVoice((v.find((x) => /natural|online|samantha|google us/i.test(x.name)) || v[0]).name);
    };
    load();
    speechSynthesis.onvoiceschanged = load;
    return () => {
      speechSynthesis.onvoiceschanged = null;
      speechSynthesis.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mark = (id?: string) => {
    document.querySelectorAll(".speaking").forEach((e) => e.classList.remove("speaking"));
    if (id) {
      const el = document.getElementById(`para-${id}`);
      el?.classList.add("speaking");
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const speak = (i: number) => {
    if (i >= flat.length) {
      setPlaying(false);
      mark();
      return;
    }
    idx.current = i;
    const u = new SpeechSynthesisUtterance(flat[i].say);
    u.voice = voices.find((v) => v.name === voice) || null;
    u.rate = rate;
    u.onend = () => speak(idx.current + 1);
    mark(flat[i].id);
    speechSynthesis.speak(u);
  };

  const toggle = () => {
    if (!isPro) {
      setUpgradeOpen(true);
      return;
    }
    if (playing) {
      speechSynthesis.cancel();
      setPlaying(false);
      mark();
    } else {
      setPlaying(true);
      speechSynthesis.cancel();
      speak(idx.current);
    }
  };

  const skip = (d: number) => {
    if (!isPro) {
      setUpgradeOpen(true);
      return;
    }
    speechSynthesis.cancel();
    const n = Math.max(0, Math.min(flat.length - 1, idx.current + d));
    if (playing) setTimeout(() => speak(n), 50);
    else idx.current = n;
  };

  if (typeof window !== "undefined" && typeof speechSynthesis === "undefined") return null;

  return (
    <>
      <div className="card-cute sticky top-14 z-20 flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 md:top-3">
        <button onClick={toggle} className="btn-pink shrink-0 rounded-full px-4 py-1.5 text-sm font-extrabold">
          {playing ? "⏸ Pause" : isPro ? "🎧 Listen" : "🔒 Listen (Pro)"}
        </button>
        <button onClick={() => skip(-1)} className="shrink-0 rounded-lg px-2 py-1 hover:bg-blush" aria-label="Previous">⏮</button>
        <button onClick={() => skip(1)} className="shrink-0 rounded-lg px-2 py-1 hover:bg-blush" aria-label="Next">⏭</button>
        <select
          value={voice}
          onChange={(e) => setVoice(e.target.value)}
          aria-label="Voice"
          className="h-9 min-w-[140px] max-w-[260px] flex-1 rounded-xl border-2 border-brand-200 bg-white px-2.5 pr-7 text-xs font-bold text-ink"
        >
          {voices.map((v) => (
            <option key={v.name} value={v.name}>
              {v.name.replace(/^Microsoft\s+|\s+-\s+English.*$/gi, "")}
            </option>
          ))}
        </select>
        <select
          value={rate}
          onChange={(e) => setRate(Number(e.target.value))}
          aria-label="Reading speed"
          className="h-9 shrink-0 rounded-xl border-2 border-brand-200 bg-white px-2.5 text-xs font-bold text-ink"
        >
          {[0.8, 1, 1.15, 1.3, 1.5].map((r) => (
            <option key={r} value={r}>
              {r}×
            </option>
          ))}
        </select>
      </div>
      {upgradeOpen && <UpgradeModal feature="listen_mode" onClose={() => setUpgradeOpen(false)} />}
    </>
  );
}
