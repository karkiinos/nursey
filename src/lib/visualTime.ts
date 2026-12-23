"use client";
import { useEffect, useSyncExternalStore } from "react";
import { localDay } from "./dates";
import { FREE_VISUAL_MINUTES } from "./plans";

// Free students get FREE_VISUAL_MINUTES of anatomy a day, tests and exploring together. Counted here second by second, and reported
// to the account about once a minute so it's the same on every device.
const KEY = "nursely_visual_time";
const REPORT_EVERY = 60;
let day = "";
let used = 0;
let unsent = 0;
let asked = false;
const listeners = new Set<() => void>();

function changed() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ day, used }));
  } catch {
    // Storage blocked: the account still counts.
  }
  listeners.forEach((l) => l());
}

/** A new day starts from zero. */
function today() {
  const now = localDay();
  if (day === now) return;
  if (day) asked = false;
  day = now;
  used = 0;
  unsent = 0;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    if (saved.day === now && saved.used > 0) used = saved.used;
  } catch {
    // Unreadable: start from the account's count.
  }
}

async function report() {
  const seconds = unsent;
  unsent = 0;
  const sentOn = day;
  const res = await fetch("/api/visual-time", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ seconds, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
    keepalive: true,
  }).catch(() => null);
  if (day !== sentOn) return;
  if (!res?.ok) {
    unsent += seconds; // sent along with the next report
    return;
  }
  const total = ((await res.json().catch(() => ({}))) as { seconds?: number | null }).seconds;
  if (typeof total !== "number" || day !== sentOn) return;
  used = Math.max(used, total + unsent);
  changed();
}

/** One more second of practice. */
export function countSecond() {
  today();
  used += 1;
  unsent += 1;
  changed();
  if (unsent >= REPORT_EVERY) void report();
}
/** Leaving practice: report what's left. */
export function finishCounting() {
  if (unsent) void report();
}

/** No touch, key or mouse for this long means she has stepped away, so the time isn't counted. */
export const AWAY_MS = 40_000;
/** Counts time spent looking around the 3D body while `on`. (A test counts its own time: see AnatomyStage.) */
export function useExploreTime(on: boolean) {
  useEffect(() => {
    if (!on) return;
    let lastMove = Date.now();
    const moved = () => {
      lastMove = Date.now();
    };
    const events = ["keydown", "pointerdown", "pointermove"] as const;
    events.forEach((e) => addEventListener(e, moved));
    addEventListener("pagehide", finishCounting);
    const timer = setInterval(() => {
      if (!document.hidden && Date.now() - lastMove <= AWAY_MS && secondsLeft() > 0) countSecond();
    }, 1000);
    return () => {
      clearInterval(timer);
      events.forEach((e) => removeEventListener(e, moved));
      removeEventListener("pagehide", finishCounting);
      finishCounting();
    };
  }, [on]);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
/** Free practice left today, in seconds. */
export const secondsLeft = () => {
  today();
  return Math.max(0, FREE_VISUAL_MINUTES * 60 - used);
};

export function useSecondsLeft() {
  useEffect(() => {
    today();
    if (asked) return;
    asked = true;
    void report();
  }, []);
  return useSyncExternalStore(subscribe, secondsLeft, () => FREE_VISUAL_MINUTES * 60);
}
export const minutesText = (seconds: number) => (seconds > 60 ? `${Math.ceil(seconds / 60)} min` : `${seconds} sec`);
