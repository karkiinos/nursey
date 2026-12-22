"use client";
import { useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";

const last = new Map<string, unknown>();

/**
 * useLiveQuery that starts from what this list held the last time it was on screen, so a page she has already opened
 * shows at once instead of blinking empty while it is read again. The fresh list replaces it a moment later.
 */
export function useSaved<T>(key: string, read: () => Promise<T>, deps: unknown[] = []): T | undefined {
  const fresh = useLiveQuery(read, deps);
  useEffect(() => {
    if (fresh !== undefined) last.set(key, fresh);
  }, [key, fresh]);
  return fresh ?? (last.get(key) as T | undefined);
}
