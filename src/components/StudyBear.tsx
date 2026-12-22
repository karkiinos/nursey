"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULT_BEAR, itemById, type BearLook } from "@/lib/bear";
import { useBear } from "@/lib/useBear";
import type { BearScene } from "./bearScene";

/** The student's own bear, wearing whatever they picked in the closet. `plain` = the standard one (public pages). */
export default function StudyBear({
  reading = false,
  plain = false,
  outfit,
  spin = false,
  className = "",
}: {
  reading?: boolean;
  plain?: boolean;
  /** Show this outfit instead of anyone's own (public pages). Keep the object the same between draws. */
  outfit?: BearLook;
  /** Drag to turn it around. */
  spin?: boolean;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<BearScene | null>(null);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const [reaction, setReaction] = useState(0);
  const [failed, setFailed] = useState(false);
  const { bear: mine } = useBear(plain || Boolean(outfit));
  const bear: BearLook = outfit ?? mine;
  const look = useRef(bear);

  useEffect(() => {
    look.current = bear;
    void scene.current?.dress(bear);
  }, [bear]);

  useEffect(() => {
    const el = canvas.current!;
    let disposed = false;
    let visible = false;
    let loading = false;
    const stop = () => {
      scene.current?.dispose();
      scene.current = null;
      el.classList.remove("is-ready");
    };
    async function load() {
      if (!visible || disposed || loading || scene.current) return;
      loading = true;
      // The page itself comes first; the picture stands in until then.
      await new Promise<void>((go) => (typeof requestIdleCallback === "function" ? requestIdleCallback(() => go(), { timeout: 1200 }) : setTimeout(go, 250)));
      if (disposed) return;
      try {
        const { createBearScene } = await import("./bearScene");
        if (disposed) return;
        const first = look.current;
        const rig = await createBearScene(el, reading, first);
        if (disposed) return rig?.dispose();
        if (!rig) return setFailed(true);
        scene.current = rig;
        // The outfit may have arrived from the account while the model was loading.
        if (look.current !== first) await rig.dress(look.current);
        if (!disposed) el.classList.add("is-ready");
      } catch {
        // The illustrated pose stays interactive if WebGL or the model is unavailable.
        stop();
        setFailed(true);
      } finally {
        loading = false;
      }
    }
    const lost = () => {
      stop();
      setFailed(true);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) void load();
      },
      { rootMargin: "120px" },
    );
    observer.observe(el);
    el.addEventListener("webglcontextlost", lost);
    return () => {
      disposed = true;
      observer.disconnect();
      el.removeEventListener("webglcontextlost", lost);
      stop();
    };
  }, [reading]);

  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const play = () => {
    if (drag.current?.moved) return; // That was a spin, not a tap.
    if (!calm()) scene.current?.play(reaction % 3);
    setReaction((n) => n + 1);
  };
  // Don't flash the standard outfit (the stand-in picture) at someone whose bear looks different.
  const own =
    bear.fur !== DEFAULT_BEAR.fur ||
    bear.shirt !== null ||
    JSON.stringify(Object.entries(bear.wear).sort()) !== JSON.stringify(Object.entries(DEFAULT_BEAR.wear).sort());

  const legendary = Object.values(bear.wear).some((id) => itemById(id)?.rarity === "legendary");

  return (
    <button
      type="button"
      className={`study-bear ${reading ? "reading" : ""} ${own && !failed ? "own" : ""} ${spin ? "spin" : ""} ${className}`}
      onClick={play}
      onPointerDown={(e) => {
        if (!spin) return;
        drag.current = { x: e.clientX, moved: false };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!scene.current) return;
        const box = e.currentTarget.getBoundingClientRect();
        if (spin && drag.current && e.buttons) {
          const by = e.clientX - drag.current.x;
          if (!drag.current.moved && Math.abs(by) < 5) return;
          drag.current = { x: e.clientX, moved: true };
          scene.current.turn((by / box.width) * 5);
          return;
        }
        if (e.pointerType !== "mouse" || calm()) return;
        scene.current.look(
          (e.clientX - box.left) / box.width - 0.5,
          (e.clientY - box.top) / box.height - 0.5,
        );
      }}
      onPointerLeave={() => {
        if (!calm()) scene.current?.look(0, 0);
      }}
      onKeyDown={(e) => {
        if (!spin || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
        e.preventDefault();
        scene.current?.turn(e.key === "ArrowLeft" ? -0.3 : 0.3);
      }}
      aria-label={spin ? "Your bear. Use the arrow keys to turn it around." : "Play with the Nursely bear"}
    >
      {legendary && <span className="bear-aura" aria-hidden />}
      <canvas ref={canvas} aria-hidden />
      {reaction > 0 && (
        <span key={reaction} className={reaction % 2 ? "bear-reaction" : "bear-reaction stars"} aria-hidden>
          <i />
          <i />
          <i />
        </span>
      )}
    </button>
  );
}
