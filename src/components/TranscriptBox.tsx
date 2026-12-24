"use client";
import { useRef, useState } from "react";
import { MAX_TRANSCRIPT } from "@/lib/transcript";

/** A box to paste, or open, what the professor said in class. */
export default function TranscriptBox({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const open = async (f: File | undefined) => {
    if (!f) return;
    setError("");
    if (!/\.(txt|vtt|srt|md)$/i.test(f.name) || f.size > 4 * MAX_TRANSCRIPT) return setError("Choose a .txt, .vtt or .srt file. For a Word file, copy the words and paste them here.");
    onChange((await f.text()).slice(0, MAX_TRANSCRIPT));
  };
  return (
    <div>
      <textarea
        value={value}
        maxLength={MAX_TRANSCRIPT}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Lecture transcript"
        placeholder="Paste the transcript from Zoom, Teams, Otter or your phone's recorder…"
        className="h-32 w-full resize-y rounded-xl border border-brand-200 bg-white px-3 py-2 text-sm"
      />
      <button type="button" onClick={() => file.current?.click()} className="text-xs font-bold text-brand-700 hover:underline">or open a .txt, .vtt or .srt file</button>
      <input ref={file} type="file" accept=".txt,.vtt,.srt,.md" hidden onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ""; }} />
      {error && <p role="alert" className="mt-1 text-xs font-semibold text-rose-600">{error}</p>}
    </div>
  );
}
