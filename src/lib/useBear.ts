"use client";
import { useEffect, useSyncExternalStore } from "react";
import { DEFAULT_BEAR, buyItem, dayIn, openChest, readBear, streakOn, type BearLook, type BearState, type Reward } from "./bear";

// One shared copy of the student's bear for every bear on the page. The account (/api/bear) is the truth;
// localStorage only lets the right outfit show straight away. Without accounts (local testing) it is the store.
const KEY = "nursely_bear";
let bear: BearState = DEFAULT_BEAR;
let loaded = false;
let localOnly = false;
let failed = false;
let request: Promise<void> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: BearState, keep = true) {
  bear = next;
  try {
    if (keep) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the account still has it.
  }
  listeners.forEach((l) => l());
}

function load() {
  if (request) return;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) set(readBear(JSON.parse(saved)));
  } catch {
    // Unreadable copy: the account's version replaces it below.
  }
  request = fetch("/api/bear", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error("bear"))))
    .then((data: { configured?: boolean; signedIn?: boolean; bear?: BearState }) => {
      localOnly = data.configured === false;
      loaded = localOnly || Boolean(data.signedIn);
      failed = false;
      // Already changing the outfit? Keep that, and take the rest from the account.
      const { wear, fur, shirt } = bear;
      if (data.bear) set(saveTimer ? { ...readBear(data.bear), wear, fur, shirt } : readBear(data.bear));
      else if (localOnly) set({ ...bear });
      else set(DEFAULT_BEAR, false);
    })
    .catch(() => {
      request = null; // Offline: try again when the next bear appears.
      failed = !loaded;
      set({ ...bear });
    });
}

const save = () => {
  saveTimer = undefined;
  if (localOnly) return;
  const { wear, fur, shirt } = bear;
  void fetch("/api/bear", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ wear, fur, shirt }),
    keepalive: true,
  }).catch(() => {});
};

/** Change the outfit. Shows at once, saves a moment later. */
export function dressBear(patch: Partial<BearLook>) {
  set({ ...bear, ...patch });
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 600);
}

async function post(body: object, problem: string) {
  const res = await fetch("/api/bear", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (!res?.ok) throw new Error(problem);
  return (await res.json()) as { reward: Reward | null; bear: BearState };
}

/** Opens today's chest. The prize isn't in the closet on screen until `keep()` is called. */
export async function rollChest(): Promise<{ reward: Reward; keep: () => void }> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const result: { reward: Reward | null; bear: BearState } = localOnly
    ? (openChest(bear, dayIn(timeZone)) ?? { reward: null, bear })
    : await post({ timeZone }, "Couldn't open the chest. Check your connection and try again.");
  const { owned, lastCrate, coins, streak } = result.bear;
  const keep = () => set({ ...bear, owned, lastCrate, coins, streak });
  if (!result.reward) {
    keep();
    throw new Error("You've already opened today's chest. Come back tomorrow!");
  }
  return { reward: result.reward, keep };
}

/** Buys something with coins. */
export async function buyForBear(id: string) {
  const problem = "Couldn't buy that. Check your connection and try again.";
  const next = localOnly ? buyItem(bear, id) : (await post({ buy: id }, problem)).bear;
  if (!next) throw new Error(problem);
  set({ ...bear, owned: next.owned, coins: next.coins });
}

/** Ask the account again, after something there changed what the bear can wear. */
export function reloadBear() {
  request = null;
  load();
}

/** After logging out: the next student on this browser starts from their own bear. */
export function forgetBear() {
  clearTimeout(saveTimer);
  saveTimer = undefined;
  request = null;
  loaded = false;
  set(DEFAULT_BEAR, false);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** `plain` = the standard bear (public pages), without asking the server. */
export function useBear(plain = false) {
  const current = useSyncExternalStore(subscribe, () => bear, () => DEFAULT_BEAR);
  useEffect(() => {
    if (!plain) load();
  }, [plain]);
  const state = plain ? DEFAULT_BEAR : current;
  const today = dayIn();
  return {
    bear: state,
    loaded,
    failed,
    chestReady: loaded && state.lastCrate < today,
    /** Which day in a row today's chest is (opened or not). */
    streak: streakOn(state, today),
  };
}
