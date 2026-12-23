"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Keyboard, MousePointerClick, Sparkles } from "lucide-react";
import AnatomyStage, { type Mode } from "./AnatomyStage";
import AnatomyViewer from "./AnatomyViewer";
import type { Focus } from "./anatomyScene";
import { MIX_SIZE, around, isMix, type StudySet } from "@/lib/anatomy";
import { PART } from "@/lib/anatomyParts";
import { FREE_VISUAL_MINUTES, useStudentProfile } from "@/lib/plans";
import { minutesText, useExploreTime, useSecondsLeft } from "@/lib/visualTime";
import Paywall from "./Paywall";

const MODES: { id: Mode; icon: typeof Keyboard; title: string; text: string }[] = [
  { id: "learn", icon: Sparkles, title: "Learn it", text: "Type each name with hints, then again from memory" },
  { id: "type", icon: Keyboard, title: "Test: type it", text: "A part lights up. Type its name from memory" },
  { id: "find", icon: MousePointerClick, title: "Test: find it", text: "You get the name. Tap it on the 3D model" },
];

/** A lesson's front page: turn the model, then pick how to study it. */
export default function AnatomyLesson({ set }: { set: StudySet }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const close = useCallback(() => setMode(null), []);
  const { isPro, account } = useStudentProfile();
  const left = useSecondsLeft();
  const free = account.loaded && !account.failed && !isPro;
  useExploreTime(free && !mode && left > 0);

  // The Test section links straight into a test: /visual/skull-hidden?go=learn
  useEffect(() => {
    const go = new URLSearchParams(location.search).get("go");
    if (!MODES.some((m) => m.id === go)) return;
    setMode(go as Mode);
    history.replaceState(history.state, "", location.pathname);
  }, []);

  const look = useMemo(() => ({ visible: [...new Set([...around(set), ...set.parts])], oneSide: set.oneSide }), [set]);
  const focus = useMemo<Focus>(() => (isMix(set) ? { view: "front" } : { fit: [...set.parts], view: PART.get(set.parts[0])!.view }), [set]);

  // A test that is open finishes its question and shows its own message first.
  if (free && !mode && left <= 0) return <Paywall feature="visual_time" />;

  return (
    <section className="card-cute lesson">
      <div className="lesson-top">
        <h1 className="font-display text-lg font-extrabold text-ink">{set.title}</h1>
      </div>
      {mode ? <div className="body-view" /> : <AnatomyViewer look={look} focus={focus} label={`3D model: ${set.title}`} />}
      <div className="lesson-start">
        <p className="text-ink-soft">
          {set.about}. {isMix(set) ? `${MIX_SIZE} random ones each time.` : `${set.parts.length} to learn.`}
        </p>
        <div className="lesson-modes">
          {MODES.map(({ id, icon: Icon, title, text }) => (
            <button key={id} type="button" onClick={() => setMode(id)}>
              <Icon aria-hidden />
              <strong>{title}</strong>
              <small>{text}</small>
            </button>
          ))}
        </div>
        {free && (
          <p className="mt-3 text-sm text-ink-soft">
            {minutesText(left)} of free practice left today. You get {FREE_VISUAL_MINUTES} minutes every day.{" "}
            <Link href="/pricing" className="font-bold text-brand-700 underline">Get unlimited</Link>
          </p>
        )}
      </div>
      {mode && <AnatomyStage set={set} mode={mode} onClose={close} />}
    </section>
  );
}
