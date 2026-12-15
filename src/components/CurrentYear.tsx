"use client";
import { useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

/**
 * This year, filled in by the browser. Pages are prerendered at build time, so printing the year there
 * would show last year (and a hydration mismatch) from January 1 until the next deploy.
 */
export default function CurrentYear() {
  const year = useSyncExternalStore(
    noSubscribe,
    () => new Date().getFullYear(),
    () => null,
  );
  return <>{year}</>;
}
