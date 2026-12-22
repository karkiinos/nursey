"use client";
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

/** What Library last had open, so the menu can go back to it. All of this lasts until the browser tab closes. */
const LIBRARY = "nursely_library";
const scrollKey = (path: string) => `nursely_scroll:${path}`;

export function keep(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // Storage blocked: it just won't be remembered.
  }
}
export function kept(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

/** useState that is still there after she visits another page. Only for parts drawn in the browser, never on the server. */
export function useKept<T>(key: string, first: T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    const saved = kept(key);
    if (saved === null) return first;
    try {
      return JSON.parse(saved) as T;
    } catch {
      return first;
    }
  });
  useEffect(() => keep(key, JSON.stringify(value)), [key, value]);
  return [value, setValue];
}

const inLibrary = (path: string) => /^\/(library$|lecture\/|folder\/|quiz\/)/.test(path);
let before = "";

/** Where the Library menu item should go: back to what was open, or to the list when something from it is open now. */
export function useLibraryLink(path: string) {
  const [href, setHref] = useState("/library");
  useEffect(() => {
    // A quiz only counts when it was opened from a lecture or folder, not from Today or Exam review.
    if (inLibrary(path) && (!path.startsWith("/quiz/") || inLibrary(before))) keep(LIBRARY, path);
    before = path;
    setHref(inLibrary(path) ? "/library" : kept(LIBRARY) || "/library");
  }, [path]);

  // Keep her place on the page too.
  useEffect(() => {
    if (!inLibrary(path)) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let y = window.scrollY;
    const save = () => {
      timer = undefined;
      keep(scrollKey(path), String(Math.round(y)));
    };
    const moved = () => {
      y = window.scrollY;
      timer ??= setTimeout(save, 200);
    };
    window.addEventListener("scroll", moved, { passive: true });
    return () => {
      window.removeEventListener("scroll", moved);
      if (timer) {
        clearTimeout(timer);
        save();
      }
    };
  }, [path]);
  return href;
}

/** Scrolls back to where she was once the page is long enough again. Call it when the Library item is tapped. */
export function returnTo(path: string) {
  const y = Number(kept(scrollKey(path)));
  if (!y || path === "/library") return;
  const stop = Date.now() + 4000;
  const look = () => {
    if (Date.now() > stop || (location.pathname !== path && Date.now() > stop - 1000)) return;
    if (location.pathname === path && document.documentElement.scrollHeight >= y + window.innerHeight) return window.scrollTo(0, y);
    setTimeout(look, 80);
  };
  setTimeout(look, 80);
}

export function forgetKept() {
  try {
    Object.keys(sessionStorage).filter((k) => k.startsWith("nursely_")).forEach((k) => sessionStorage.removeItem(k));
  } catch {
    // Nothing was saved.
  }
}
