"use client";

import { useEffect, useState } from "react";

/** What follows "Study". "/" breaks the line everywhere, "|" on phones only, "^" on wider screens only. */
const LINES = ["what your/professor|actually taught.", "like|you're^playing|a game.", "and/actually|have fun."];
const HOLD = [4200, 2600, 2600];
const BREAKS: Record<string, string> = { "/": "", "|": "on-phone", "^": "off-phone" };

/** The home page's headline. It deletes itself and types the next one; screen readers and search engines get the first. */
export default function RetypedHeadline() {
  const [{ line, shown, erasing }, set] = useState({ line: 0, shown: LINES[0].length, erasing: false });
  const full = shown === LINES[line].length;

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const wait = erasing ? 32 : full ? HOLD[line] : 62;
    const step = () => {
      // Rest while the headline can't be seen.
      if (document.hidden || scrollY > innerHeight || document.documentElement.classList.contains("stage-open")) {
        timer = window.setTimeout(step, 600);
        return;
      }
      set((now) => {
        if (now.erasing && now.shown === 0) return { line: (now.line + 1) % LINES.length, shown: 1, erasing: false };
        if (now.erasing) return { ...now, shown: now.shown - 1 };
        if (now.shown === LINES[now.line].length) return { ...now, shown: now.shown - 1, erasing: true };
        return { ...now, shown: now.shown + 1 };
      });
    };
    timer = window.setTimeout(step, wait);
    return () => clearTimeout(timer);
  }, [line, shown, erasing, full]);

  return (
    <h1>
      <span className="sr-only">Study what your professor actually taught.</span>
      <span aria-hidden>
        Study{" "}
        {[...LINES[line].slice(0, shown)].map((letter, i) =>
          letter in BREAKS ? (
            <span key={i}>
              {" "}
              <br className={BREAKS[letter]} />
            </span>
          ) : (
            letter
          ),
        )}
        <i className={full ? "caret" : "caret typing"} />
      </span>
    </h1>
  );
}
