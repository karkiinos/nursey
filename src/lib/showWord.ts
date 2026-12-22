"use client";
import { useSyncExternalStore } from "react";

// "Show the word" in the anatomy typing screen: the name stays visible to type over. Remembered on this device.
const KEY = "nursely_show_word";
let on: boolean | null = null;
const listeners = new Set<() => void>();

function showing() {
  if (on === null) {
    try {
      on = localStorage.getItem(KEY) === "on";
    } catch {
      on = false;
    }
  }
  return on;
}

export function setShowWord(next: boolean) {
  on = next;
  try {
    localStorage.setItem(KEY, next ? "on" : "off");
  } catch {
    // Storage blocked: it lasts until the page closes.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useShowWord = () => useSyncExternalStore(subscribe, showing, () => false);
