"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, EyeOff, Search, Undo2, X } from "lucide-react";
import AnatomyViewer from "@/components/AnatomyViewer";
import type { Focus } from "@/components/anatomyScene";
import { LAYERS, MIXES, SETS, plain } from "@/lib/anatomy";
import { PART, PARTS, type Layer } from "@/lib/anatomyParts";
import { useVisualProgress } from "@/lib/visual";
import Paywall from "@/components/Paywall";
import { useStudentProfile } from "@/lib/plans";
import { useExploreTime, useSecondsLeft } from "@/lib/visualTime";

const WHOLE: Focus = { view: "front" };

export default function VisualStudyPage() {
  const progress = useVisualProgress();
  const { isPro, account } = useStudentProfile();
  const left = useSecondsLeft();
  const free = account.loaded && !account.failed && !isPro;
  useExploreTime(free && left > 0);
  const [layers, setLayers] = useState<Layer[]>(["bones"]);
  const [hidden, setHidden] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [focus, setFocus] = useState<Focus>(WHOLE);
  const [query, setQuery] = useState("");
  const part = picked ? PART.get(picked) : undefined;

  const look = useMemo(
    () => ({
      visible: PARTS.filter((p) => layers.includes(p.layer) && !hidden.includes(p.id)).map((p) => p.id),
      marks: picked ? { [picked]: "target" as const } : {},
    }),
    [layers, hidden, picked],
  );

  const found = useMemo(() => {
    const q = plain(query);
    if (q.length < 2) return [];
    return PARTS.filter((p) => [p.name, ...p.also].some((n) => plain(n).includes(q) || n.toLowerCase().includes(query.trim().toLowerCase()))).slice(0, 8);
  }, [query]);

  const open = (id: string) => {
    const p = PART.get(id)!;
    setLayers((on) => (on.includes(p.layer) ? on : [...on, p.layer]));
    setHidden((h) => h.filter((x) => x !== id));
    setPicked(id);
    setFocus({ id, view: p.view, zoom: 0.12 });
    setQuery("");
  };
  const toggle = (layer: Layer) => {
    const on = layers.includes(layer);
    // Always leave one layer showing.
    if (on && layers.length === 1) return;
    setLayers(on ? layers.filter((l) => l !== layer) : [...layers, layer]);
    if (on && part?.layer === layer) setPicked(null);
  };

  if (free && left <= 0) return <Paywall feature="visual_time" />;

  return (
    <div className="visual space-y-8">
      <div className="page-intro">
        <h1 className="font-display text-2xl font-extrabold text-ink sm:text-3xl">Visual study</h1>
        <p className="mt-0.5 text-sm text-ink-soft">See it on a real 3D body, then type it from memory.</p>
      </div>

      <section className="test-hero" aria-labelledby="test-title">
        <div className="test-words">
          <h2 id="test-title">Test yourself</h2>
          <p>A part glows green. Type its name from memory.</p>
          <div className="test-go">
            <Link href="/visual/skull-hidden?go=learn" className="main">
              Try the six hidden skull bones <ArrowRight size={18} aria-hidden />
            </Link>
            {MIXES.map((m) => (
              <Link key={m.id} href={`/visual/${m.id}?go=type`}>
                {m.title}
                {progress[m.id] && <b>{progress[m.id].best}%</b>}
              </Link>
            ))}
          </div>
        </div>
        <div className="test-demo" aria-hidden>
          <span className="side left" />
          <span className="skull" />
          <span className="side right" />
          <p><span>sphenoid</span></p>
        </div>
      </section>

      <section className="card-cute body-card" aria-label="Explore the body">
        <AnatomyViewer look={look} focus={focus} onPick={setPicked} label="3D human body. Drag to turn it, tap a part to see its name. You can also use the search box.">
          <div className="body-layers" role="group" aria-label="What to show">
            {LAYERS.map((l) => (
              <button key={l.id} type="button" aria-pressed={layers.includes(l.id)} onClick={() => toggle(l.id)}>
                <i className={l.id} aria-hidden />
                {l.label}
              </button>
            ))}
          </div>
        </AnatomyViewer>

        <div className="body-side">
          <div className="relative">
            <label className="body-search">
              <Search size={17} aria-hidden />
              <span className="sr-only">Find a part</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && found[0] && open(found[0].id)}
                placeholder="Find a bone, muscle or ligament"
                autoComplete="off"
              />
            </label>
            {query.trim().length > 1 && (
              <ul className="body-found">
                {found.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => open(p.id)}>
                      {p.name}
                      <small>{LAYERS.find((l) => l.id === p.layer)!.label}</small>
                    </button>
                  </li>
                ))}
                {!found.length && <li className="px-4 py-3 text-sm text-ink-soft">No match. Try another spelling.</li>}
              </ul>
            )}
          </div>

          <div aria-live="polite">
            {part ? (
              <div className="body-info">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-display text-2xl font-extrabold text-ink first-letter:uppercase">{part.name}</h2>
                  <button type="button" aria-label="Close" onClick={() => setPicked(null)} className="rounded-full p-1.5 hover:bg-brand-50"><X size={18} /></button>
                </div>
                <p className="mt-2 text-ink-soft">{part.what}</p>
                <p className="body-why"><strong>Good to know</strong>{part.why}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className="btn-soft rounded-full px-4 py-2 text-sm font-bold" onClick={() => setFocus({ id: part.id, view: part.view, zoom: 0.12 })}>Zoom to it</button>
                  <button type="button" className="btn-soft inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold" onClick={() => { setHidden([...hidden, part.id]); setPicked(null); }}>
                    <EyeOff size={15} aria-hidden /> Hide it
                  </button>
                </div>
              </div>
            ) : (
              <div className="body-info">
                <h2 className="font-display text-xl font-extrabold text-ink">Tap any part</h2>
                <p className="mt-2 text-ink-soft">You&apos;ll see its name, what it does and why it matters to a nurse. Hide a muscle to see what&apos;s underneath.</p>
              </div>
            )}
          </div>

          <div className="mt-auto flex flex-wrap gap-2">
            {!!hidden.length && (
              <button type="button" className="btn-soft inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold" onClick={() => setHidden([])}>
                <Undo2 size={15} aria-hidden /> Show {hidden.length} hidden
              </button>
            )}
            {focus !== WHOLE && (
              <button type="button" className="btn-soft rounded-full px-4 py-2 text-sm font-bold" onClick={() => setFocus(WHOLE)}>Whole body</button>
            )}
          </div>
        </div>
      </section>

      {LAYERS.map((layer) => (
        <section key={layer.id}>
          <h2 className="font-display text-2xl font-extrabold text-ink">{layer.label}</h2>
          <div className="body-sets">
            {SETS.map((set, i) => {
              if (set.layer !== layer.id) return null;
              const done = progress[set.id];
              return (
                <Link key={set.id} href={`/visual/${set.id}`} className="card-cute body-set">
                  <span className="body-thumb" style={{ backgroundPosition: `${(i % 5) * 25}% ${Math.floor(i / 5) * (100 / 3)}%` }} aria-hidden />
                  <strong>{set.title}</strong>
                  <small>{set.about}</small>
                  <span className="body-score">
                    {set.parts.length} to learn
                    {done && <b className={done.due <= Date.now() ? "due" : ""}>{done.due <= Date.now() ? "Review today" : `Best ${done.best}%`}</b>}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      ))}

      <p className="text-xs text-ink-mute">
        3D models adapted from{" "}
        <a className="underline" href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html" target="_blank" rel="noreferrer">BodyParts3D</a>, © The Database Center
        for Life Science, licensed under{" "}
        <a className="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC Attribution 4.0 International</a>. Nursely simplified them
        and added the lats, abs, jaw muscles, pubic symphysis and knee ligaments. For studying only, not for clinical use.
      </p>
    </div>
  );
}
