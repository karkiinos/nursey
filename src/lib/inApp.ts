"use client";
import { useSyncExternalStore } from "react";

/** The browser built into Instagram, TikTok, etc. Google refuses to log anyone in there. */
export function insideAnotherApp() {
  return /TikTok|musical_ly|Bytedance|BytedanceWebview|Instagram|Barcelona|FBAN|FBAV|FB_IAB|Snapchat|Pinterest\/|LinkedInApp|Twitter for|; wv\)/i.test(navigator.userAgent);
}
const neverChanges = () => () => {};
export const useInsideAnotherApp = () => useSyncExternalStore(neverChanges, insideAnotherApp, () => false);

export const isAndroid = () => /Android/i.test(navigator.userAgent);

/** The app she's stuck inside, by name. */
export function hostApp() {
  const ua = navigator.userAgent;
  if (/Instagram/i.test(ua)) return "Instagram";
  if (/TikTok|musical_ly|Bytedance/i.test(ua)) return "TikTok";
  if (/Barcelona/i.test(ua)) return "Threads";
  if (/Snapchat/i.test(ua)) return "Snapchat";
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return "Facebook";
  return "This app";
}

/**
 * An address that asks the phone to open a page in its real browser. Android has an official way (intent:).
 * On iPhones, x-safari-https: works on iOS 17 and later, but Apple doesn't document it, so always show the
 * steps by hand as well.
 */
export function outsideLink(url: string) {
  const { protocol, host, pathname, search } = new URL(url);
  const scheme = protocol.replace(":", "");
  return isAndroid()
    ? `intent://${host}${pathname}${search}#Intent;scheme=${scheme};action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`
    : `x-safari-${scheme}://${host}${pathname}${search}`;
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Some in-app browsers block the clipboard; the old way still works in most of them.
    const box = document.createElement("textarea");
    box.value = text;
    box.style.cssText = "position:fixed;opacity:0";
    (document.querySelector("dialog[open]") ?? document.body).append(box);
    box.select();
    const ok = document.execCommand("copy");
    box.remove();
    return ok;
  }
}
