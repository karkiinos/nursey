"use client";

import { useEffect, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import type { AnatomyScene, Card, Focus, Look } from "./anatomyScene";

/** A test's row of models: one in the middle, its neighbours at the sides. */
export function AnatomyDeck({ cards, at, cheer, onPick, label }: { cards: Card[]; at: number; cheer: number; onPick?: (id: string) => void; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<AnatomyScene | null>(null);
  const now = useRef({ cards, at, onPick });
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    now.current = { cards, at, onPick };
  });
  useEffect(() => {
    const el = canvas.current!;
    let disposed = false;
    const fail = () => !disposed && setState("failed");
    const lost = (e: Event) => {
      e.preventDefault();
      fail();
    };
    el.addEventListener("webglcontextlost", lost);
    (async () => {
      const { createAnatomyScene } = await import("./anatomyScene");
      if (disposed) return;
      const made = await createAnatomyScene(el, (id) => now.current.onPick?.(id));
      if (!made) return fail();
      if (disposed) return made.dispose();
      scene.current = made;
      await made.deck(now.current.cards, now.current.at);
      if (!disposed) setState("ready");
    })().catch(fail);
    return () => {
      disposed = true;
      el.removeEventListener("webglcontextlost", lost);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [attempt]);
  useEffect(() => {
    if (state === "ready") scene.current?.deck(cards, at).catch(() => setState("failed"));
  }, [cards, at, state]);
  useEffect(() => {
    if (cheer) scene.current?.cheer();
  }, [cheer]);

  return (
    <div className="stage-view">
      <canvas key={attempt} ref={canvas} role="img" aria-label={label} className={state === "ready" ? "is-ready" : ""} />
      {state === "loading" && (
        <p className="body-note" role="status">
          <span className="body-spinner" aria-hidden />
          Loading the 3D model…
        </p>
      )}
      {state === "failed" && (
        <div className="body-note" role="alert">
          <p>The 3D model couldn&apos;t load. Check your connection and try again.</p>
          <button
            type="button"
            className="btn-soft rounded-full px-5 py-2 text-sm font-bold"
            onClick={() => {
              setState("loading");
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </button>
        </div>
      )}
    </div>
  );
}

/** The 3D body. `look` says what to draw; a new `focus` object flies the camera there. */
export default function AnatomyViewer({
  look,
  focus,
  onPick,
  label,
  children,
}: {
  look: Look;
  focus: Focus;
  onPick?: (id: string) => void;
  label: string;
  children?: React.ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<AnatomyScene | null>(null);
  const now = useRef({ look, focus, onPick });
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const placed = useRef(false);

  useEffect(() => {
    now.current = { look, focus, onPick };
  });

  useEffect(() => {
    const el = canvas.current!;
    let disposed = false;
    placed.current = false;
    const fail = () => !disposed && setState("failed");
    const lost = (e: Event) => {
      e.preventDefault();
      fail();
    };
    el.addEventListener("webglcontextlost", lost);
    (async () => {
      const { createAnatomyScene } = await import("./anatomyScene");
      if (disposed) return;
      const made = await createAnatomyScene(el, (id) => now.current.onPick?.(id));
      if (!made) return fail();
      if (disposed) return made.dispose();
      scene.current = made;
      await made.show(now.current.look);
      if (disposed) return;
      made.focus(now.current.focus, true);
      placed.current = true;
      setState("ready");
    })().catch(fail);
    return () => {
      disposed = true;
      el.removeEventListener("webglcontextlost", lost);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [attempt]);

  // Parts first, then the camera: it measures what is drawn.
  useEffect(() => {
    if (!placed.current) return;
    let current = true;
    scene.current
      ?.show(look)
      .then(() => current && scene.current?.focus(now.current.focus))
      .catch(() => current && setState("failed"));
    return () => {
      current = false;
    };
    // The look alone must not move the camera, so `focus` decides when this pair runs together.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);
  useEffect(() => {
    if (placed.current) scene.current?.show(look).catch(() => setState("failed"));
  }, [look]);

  return (
    <div className="body-view">
      {/* A new canvas for every try: a lost WebGL context can't be reused. */}
      <canvas key={attempt} ref={canvas} role="img" aria-label={label} className={state === "ready" ? "is-ready" : ""} />
      {state === "loading" && (
        <p className="body-note" role="status">
          <span className="body-spinner" aria-hidden />
          Loading the 3D model…
        </p>
      )}
      {state === "failed" && (
        <div className="body-note" role="alert">
          <p>The 3D model couldn&apos;t load. Check your connection and try again.</p>
          <button
            type="button"
            className="btn-soft mt-3 rounded-full px-5 py-2 text-sm font-bold"
            onClick={() => {
              setState("loading");
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </button>
        </div>
      )}
      {state === "ready" && (
        <div className="body-tools">
          <button type="button" aria-label="Zoom in" onClick={() => scene.current?.zoom(0.75)}><Plus size={18} /></button>
          <button type="button" aria-label="Zoom out" onClick={() => scene.current?.zoom(1.33)}><Minus size={18} /></button>
          <button type="button" aria-label="Reset the view" onClick={() => scene.current?.focus(focus)}><RotateCcw size={16} /></button>
        </div>
      )}
      {children}
    </div>
  );
}
