"use client";
import { db } from "./db";
import { forgetKept } from "./kept";

/** Nursely's own keys in this browser's localStorage (profile, streaks, theme, sidebar, tips…). */
const OWN_KEY = /^(nursey|nursely)[_-]/;

/**
 * Removes everything Nursely keeps on this device: every lecture, file, quiz, flashcard, chat and exam
 * (IndexedDB), plus the per-device settings in localStorage. For shared or school computers.
 * Lectures only live on the device, so they can't be brought back afterwards.
 */
export async function clearDeviceData() {
  await db.transaction("rw", db.tables, () => Promise.all(db.tables.map((t) => t.clear())));
  forgetKept();
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && OWN_KEY.test(k)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Storage blocked: nothing saved there to remove.
  }
}
