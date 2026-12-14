"use client";

import { useEffect, useRef, useState } from "react";
import type { BearScene } from "./bearScene";

export default function StudyBear({
  reading = false,
  className = "",
}: {
  reading?: boolean;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<BearScene | null>(null);
  const [reaction, setReaction] = useState(0);

  useEffect(() => {
    const el = canvas.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    let visible = false;
    let loading = false;
    const stop = () => {
      scene.current?.dispose();
      scene.current = null;
      el.classList.remove("is-ready");
    };
    async function load() {
      if (motion.matches) return stop();
      if (!visible || disposed || loading || scene.current) return;
      loading = true;
      try {
        const { createBearScene } = await import("./bearScene");
        if (disposed || motion.matches) return;
        const rig = await createBearScene(el, reading);
        if (disposed || motion.matches) return rig?.dispose();
        if (!rig) return;
        scene.current = rig;
        el.classList.add("is-ready");
      } catch {
        // The illustrated pose stays interactive if WebGL or the model is unavailable.
        stop();
      } finally {
        loading = false;
      }
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) void load();
      },
      { rootMargin: "120px" },
    );
    observer.observe(el);
    motion.addEventListener("change", load);
    el.addEventListener("webglcontextlost", stop);
    return () => {
      disposed = true;
      observer.disconnect();
      motion.removeEventListener("change", load);
      el.removeEventListener("webglcontextlost", stop);
      stop();
    };
  }, [reading]);

  const play = () => {
    scene.current?.play(reaction % 3);
    setReaction((n) => n + 1);
  };

  return (
    <button
      type="button"
      className={`study-bear ${reading ? "reading" : ""} ${className}`}
      onClick={play}
      onPointerMove={(e) => {
        if (!scene.current || e.pointerType !== "mouse") return;
        const box = e.currentTarget.getBoundingClientRect();
        scene.current.look(
          (e.clientX - box.left) / box.width - 0.5,
          (e.clientY - box.top) / box.height - 0.5,
        );
      }}
      onPointerLeave={() => scene.current?.look(0, 0)}
      aria-label="Play with the Nursely bear"
    >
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
