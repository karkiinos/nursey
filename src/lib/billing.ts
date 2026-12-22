"use client";
import { forgetBear } from "./useBear";
import { useEffect, useRef } from "react";
import type { BillingCycle } from "./plans";
import { refreshAccount } from "./plans";
import { endServerSession, firebaseAuth, firebaseConfigured } from "./firebase/client";

async function post(path: string, body: unknown = {}) {
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data } as { ok: boolean; status: number; data: { url?: string; error?: string; code?: string } };
}

/** Sends the student to Stripe Checkout for Pro. Not signed in → sign-up page first. Returns an error message or null. */
export async function startCheckout(cycle: BillingCycle): Promise<string | null> {
  const { ok, data } = await post("/api/stripe/checkout", { cycle });
  if (ok && data.url) {
    window.location.href = data.url;
    return null;
  }
  if (data.code === "login_required") {
    window.location.href = `/signup?next=${encodeURIComponent(`/pricing?plan=${cycle}`)}`;
    return null;
  }
  return data.error || "Couldn't open checkout. Please try again.";
}

/** Opens the Stripe Customer Portal (change card, switch monthly/yearly, cancel). */
export async function openBillingPortal(): Promise<string | null> {
  const { ok, data } = await post("/api/stripe/portal");
  if (ok && data.url) {
    window.location.href = data.url;
    return null;
  }
  return data.error || "Couldn't open billing. Please try again.";
}

/**
 * Runs `reset` when the browser restores this page from its back/forward cache (e.g. Back from Stripe),
 * so buttons left on "One moment…" before leaving work again.
 */
export function useResetOnBackForward(reset: () => void) {
  const latest = useRef(reset);
  useEffect(() => {
    latest.current = reset;
  });
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) latest.current();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);
}

export async function signOut() {
  await endServerSession();
  if (firebaseConfigured) await firebaseAuth().signOut().catch(() => {});
  forgetBear();
  await refreshAccount();
}
