"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Lecture } from "@/lib/db";
import { buildGuide } from "@/lib/client";
import { useStudentProfile } from "@/lib/plans";
import { Cited } from "./Source";
import UpgradeModal from "./UpgradeModal";

type Para = { id: string; heading?: string; text: string; node: React.ReactNode };

const SECTION_ICONS: Record<string, string> = {
  Overview: "🎀",
  "Key points": "✨",
  "Nursing concepts": "🩺",
  Medications: "💊",
  "Labs & values": "🧪",
  "Core definitions": "📖",
  "Priorities & safety": "🚩",
  "NCLEX-style focus": "🎯",
  "Memory tips": "💡",
};

export default function GuideView({ lecture }: { lecture: Lecture }) {
  const g = lecture.guide;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const L = lecture.id;

  const sections = useMemo(() => {
    if (!g) return [];
    const s: { title: string; paras: Para[] }[] = [];
    const add = (title: string, paras: Para[]) => paras.length && s.push({ title, paras });
    const p = (id: string, text: string, node?: React.ReactNode): Para => ({ id, text, node: node ?? <Cited text={text} lectureId={L} /> });
    add("Overview", [p("ov", g.overview)]);
    add("Key points", g.key_points.map((k, i) => p(`kp${i}`, k.point, <><Cited text={k.point} lectureId={L} /> <Src s={k.source} L={L} /></>)));
    add("Nursing concepts", g.nursing_concepts.map((c, i) => p(`nc${i}`, `${c.concept}. ${c.explanation}`, <><b>{c.concept}.</b> <Cited text={c.explanation} lectureId={L} /> <Src s={c.source} L={L} /></>)));
    add("Medications", g.medications.map((m, i) =>
      p(`md${i}`, `${m.name}, ${m.drug_class}. Action: ${m.action}. Used for: ${m.indications}. Adverse effects: ${m.adverse_effects}. Nursing considerations: ${m.nursing_considerations}. Teaching: ${m.client_teaching}.`,
        <div className="rounded-2xl border border-brand-100 bg-brand-50/40 p-3.5">
          <div className="font-bold text-brand-900">
            💊 {m.name} <span className="font-medium text-brand-600">· {m.drug_class}</span> <Src s={m.source} L={L} />
          </div>
          <dl className="mt-2 grid gap-x-3 gap-y-1 text-sm sm:grid-cols-[9.5rem_1fr]">
            <dt className="font-semibold text-[#7a5467]">Action</dt><dd>{m.action}</dd>
            <dt className="font-semibold text-[#7a5467]">Used for</dt><dd>{m.indications}</dd>
            <dt className="font-semibold text-rose-700">Adverse / report</dt><dd>{m.adverse_effects}</dd>
            <dt className="font-semibold text-brand-700">Nursing care</dt><dd>{m.nursing_considerations}</dd>
            <dt className="font-semibold text-lavender-700">Client teaching</dt><dd>{m.client_teaching}</dd>
          </dl>
        </div>)));
    add("Labs & values", g.labs_values.map((l, i) => p(`lb${i}`, `${l.test}: ${l.value}. ${l.significance}`, <><b>{l.test}:</b> <span className="rounded-md bg-brand-50 px-1.5 py-0.5 font-semibold text-brand-700">{l.value}</span> — {l.significance} <Src s={l.source} L={L} /></>)));
    add("Core definitions", g.core_definitions.map((d, i) => p(`df${i}`, `${d.term}: ${d.definition}`, <><b>{d.term}:</b> {d.definition} <Src s={d.source} L={L} /></>)));
    add("Priorities & safety", g.priorities_safety.map((x, i) => p(`ps${i}`, x.point, <>🚩 {x.point} <Src s={x.source} L={L} /></>)));
    add("NCLEX-style focus", g.nclex_focus.map((f, i) => p(`nx${i}`, `${f.focus}. ${f.why}`, <><b>{f.focus}</b> — {f.why} <Src s={f.source} L={L} /></>)));
    add("Memory tips", g.memory_tips.map((t, i) => p(`mt${i}`, t)));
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
        <p className="text-[#6b4658]">No study guide yet.</p>
        <button onClick={regen} disabled={busy} className="btn-pink mt-3 rounded-xl px-4 py-2 text-sm font-bold disabled:opacity-50">
          {busy ? "Writing…" : "Write nursing study guide ✨"}
        </button>
        {err && <p className="mt-2 text-sm text-rose-600">{err}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Listen sections={sections} />
      {sections.map((s) => (
        <section key={s.title} className="card-cute rounded-3xl p-5">
          <h2 className="mb-2.5 flex items-center gap-2 text-lg font-extrabold text-brand-700">
            <span>{SECTION_ICONS[s.title] || "💗"}</span>
            <span>{s.title}</span>
          </h2>
          <ul className={`space-y-2 ${s.title === "Overview" || s.title === "Medications" ? "" : "list-disc pl-5"}`}>
            {s.paras.map((p) => (
              <li key={p.id} id={`para-${p.id}`} className="px-1 leading-relaxed text-[#3a1f2d]">
                {p.node}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div className="text-center">
        <button onClick={regen} disabled={busy} className="text-xs text-[#8a6578] underline hover:text-brand-700 disabled:opacity-50">
          {busy ? "Rewriting the guide…" : "Rewrite study guide"}
        </button>
        {err && <p className="mt-2 text-sm text-rose-600">{err}</p>}
      </div>
    </div>
  );
}

function Src({ s, L }: { s: string; L: string }) {
  if (!s) return null;
  return <span className="whitespace-nowrap text-xs text-[#9e7a8c]">(<Cited text={s} lectureId={L} />)</span>;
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
  const flat = useMemo(() => sections.flatMap((s) => s.paras.map((p, i) => ({ ...p, say: (i === 0 ? s.title + ". " : "") + p.text }))), [sections]);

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
      <div className="card-cute sticky top-16 z-20 flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 shadow-md">
        <button onClick={toggle} className="btn-pink shrink-0 rounded-xl px-4 py-1.5 text-sm font-bold">
          {playing ? "⏸ Pause" : isPro ? "🎧 Listen" : "🔒 Listen (Pro)"}
        </button>
        <button onClick={() => skip(-1)} className="shrink-0 rounded-lg px-2 py-1 hover:bg-brand-50" aria-label="Previous">⏮</button>
        <button onClick={() => skip(1)} className="shrink-0 rounded-lg px-2 py-1 hover:bg-brand-50" aria-label="Next">⏭</button>
        <select
          value={voice}
          onChange={(e) => setVoice(e.target.value)}
          aria-label="Voice"
          className="h-9 min-w-0 max-w-[165px] flex-1 truncate rounded-xl border border-brand-200 bg-white px-2.5 text-xs sm:max-w-[220px]"
        >
          {voices.map((v) => <option key={v.name} value={v.name}>{v.name}</option>)}
        </select>
        <select
          value={rate}
          onChange={(e) => setRate(Number(e.target.value))}
          aria-label="Reading speed"
          className="h-9 shrink-0 rounded-xl border border-brand-200 bg-white px-2 text-xs"
        >
          {[0.8, 1, 1.15, 1.3, 1.5].map((r) => <option key={r} value={r}>{r}×</option>)}
        </select>
      </div>
      {upgradeOpen && <UpgradeModal feature="listen_mode" onClose={() => setUpgradeOpen(false)} />}
    </>
  );
}
