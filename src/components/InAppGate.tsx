"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Check, Copy, ExternalLink } from "lucide-react";
import StudyBear from "./StudyBear";
import StudyDialog from "./StudyDialog";
import { copyText, hostApp, isAndroid, outsideLink, useInsideAnotherApp } from "@/lib/inApp";
import { useStudentProfile } from "@/lib/plans";

// Where a new student lands from a link in bio. Shared quizzes work without logging in, so they aren't stopped.
const PAGES = ["/", "/login", "/signup", "/pricing", "/faq"];
let dismissed = false;

/** Opened from Instagram or TikTok: one tap to carry on in the phone's real browser, where Google login works. */
export default function InAppGate() {
  const path = usePathname();
  const inApp = useInsideAnotherApp();
  const { profile, hydrated } = useStudentProfile();
  const [closed, setClosed] = useState(dismissed);
  const [tried, setTried] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  const [round, setRound] = useState(0); // login can't work here, so the phone's Back button brings this right back
  const login = path === "/login" || path === "/signup";

  // Still here a moment after tapping: the phone ignored the link, so show how to do it by hand.
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => {
      setWaiting(false);
      if (!document.hidden) setTried(true);
    }, 1400);
    return () => clearTimeout(timer);
  }, [waiting]);

  if (!inApp || !hydrated || profile.signedIn || !PAGES.includes(path) || (closed && !login)) return null;

  const app = hostApp();
  // The button goes straight to signing up; a login page keeps its own address, with where to go next.
  const target = () => (login ? location.href : `${location.origin}/signup`);
  const close = () => {
    if (login) return setRound((n) => n + 1);
    dismissed = true;
    setClosed(true);
  };

  return (
    <StudyDialog key={round} label="Open Nursely in your browser" onClose={close}>
      <div className="card-cute gate">
        <StudyBear plain className="mx-auto w-24" />
        <h2 className="font-display text-2xl font-extrabold text-ink">One quick tap to get in</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
          {app} doesn&apos;t allow Google sign-in. Open Nursely in your browser and your first lecture is free.
        </p>
        <a
          ref={(el) => el?.setAttribute("autofocus", "")} // showModal reads the attribute, which React's autoFocus doesn't set
          href={outsideLink(target())}
          onClick={() => setWaiting(true)}
          className="btn-pink mt-5 flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-base font-bold"
        >
          <ExternalLink size={19} aria-hidden /> Open in {isAndroid() ? "my browser" : "Safari"}
        </a>
        {tried && (
          <ol className="gate-steps" role="status">
            <li><b>1</b><span>Tap <strong>•••</strong> at the top or bottom of the screen</span></li>
            <li><b>2</b><span>Choose <strong>Open in {isAndroid() ? "browser" : "external browser"}</strong></span></li>
          </ol>
        )}
        <button
          type="button"
          onClick={async () => {
            const ok = await copyText(target());
            setCopied(ok);
            setError(!ok);
          }}
          className="btn-soft mt-2.5 flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-bold"
        >
          {copied ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />}
          {copied ? "Copied. Paste it in your browser" : "Copy link instead"}
        </button>
        {error && <p role="alert" className="mt-2 text-xs font-semibold text-rose-700">Couldn&apos;t copy it. Type nursely.me into your browser.</p>}
        {login ? (
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a href="/" onClick={() => { dismissed = true; }} className="mt-4 inline-block text-sm font-bold text-ink-soft">Back to the home page</a>
        ) : (
          <button type="button" onClick={close} className="mt-4 text-sm font-bold text-ink-soft">Just look around first</button>
        )}
      </div>
    </StudyDialog>
  );
}
