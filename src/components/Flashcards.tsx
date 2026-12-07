"use client";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type Card } from "@/lib/db";
import { generateCards } from "@/lib/client";
import { schedule, previewIntervals, type Grade } from "@/lib/study";
import { recordStudyActivity } from "@/lib/plans";
import { Cited } from "./Source";

export default function Flashcards({ lectureId }: { lectureId?: string }) {
  const cards = useLiveQuery(
    () => (lectureId ? db.cards.where({ lectureId }).toArray() : db.cards.toArray()),
    [lectureId],
  );
  const [flipped, setFlipped] = useState(false);
  const [cram, setCram] = useState(false);
  const [browse, setBrowse] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [cramIdx, setCramIdx] = useState(0);

  if (!cards) return null;
  const due = cards.filter((c) => c.due <= Date.now()).sort((a, b) => a.due - b.due);
  const queue = cram ? cards : due;
  const card: Card | undefined = cram ? cards[cramIdx % Math.max(cards.length, 1)] : due[0];

  const grade = async (g: Grade) => {
    if (!card) return;
    setFlipped(false);
    recordStudyActivity();
    if (cram) setCramIdx((i) => i + 1);
    else await db.cards.update(card.id, schedule(card, g));
  };

  const more = async () => {
    if (!lectureId) return;
    setBusy(true);
    setErr("");
    try {
      await generateCards(lectureId, 20);
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };

  const iv = card ? previewIntervals(card) : null;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-brand-100 px-3 py-0.5 text-xs font-bold text-brand-700">{due.length} due</span>
        <span className="text-xs text-[#8a6578]">· {cards.length} total cards</span>
        <div className="ml-auto flex gap-2">
          <button
            onClick={() => { setCram(!cram); setFlipped(false); }}
            className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
              cram ? "bg-brand-600 text-white" : "border border-brand-200 bg-white text-brand-700 hover:bg-brand-50"
            }`}
          >
            {cram ? "Cram mode on ✨" : "Cram all"}
          </button>
          <button
            onClick={() => setBrowse(!browse)}
            className="rounded-full border border-brand-200 bg-white px-3.5 py-1 text-xs font-semibold text-[#6b4658] hover:bg-brand-50"
          >
            {browse ? "Study" : "Browse"}
          </button>
          {lectureId && (
            <button
              onClick={more}
              disabled={busy}
              className="rounded-full border border-brand-200 bg-white px-3.5 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-50"
            >
              {busy ? "Making…" : "+20 cards"}
            </button>
          )}
        </div>
      </div>
      {err && <p className="text-sm text-rose-600">{err}</p>}

      {browse ? (
        <div className="card-cute divide-y divide-brand-100 rounded-3xl">
          {cards.map((c) => (
            <div key={c.id} className="grid gap-1 p-4 text-sm sm:grid-cols-2 sm:gap-4">
              <div className="font-bold text-brand-900">{c.front}</div>
              <div className="text-[#4a2b3b]">
                {c.back} <span className="text-xs text-[#9e7a8c]">(<Cited text={c.source} lectureId={c.lectureId} />)</span>
              </div>
            </div>
          ))}
        </div>
      ) : !card || !queue.length ? (
        <div className="card-cute rounded-3xl p-8 text-center">
          <div className="text-4xl">🎉💗</div>
          <p className="mt-2 font-extrabold text-brand-900">All caught up, Future RN!</p>
          <p className="text-sm text-[#6b4658]">
            {cards.length ? "Come back later for due cards, or tap Cram all to review everything before exam day." : "No flashcards yet."}
          </p>
        </div>
      ) : (
        <>
          <button
            onClick={() => setFlipped(!flipped)}
            className="card-cute flex min-h-64 w-full flex-col items-center justify-center rounded-3xl bg-gradient-to-b from-white to-brand-50/40 p-7 text-center transition hover:border-brand-300"
          >
            <div className="mb-2 rounded-full bg-lavender-100 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wide text-lavender-700">
              {card.topic}
            </div>
            <div className="text-lg font-extrabold text-brand-900">{card.front}</div>
            {flipped ? (
              <div className="mt-4 border-t border-brand-100 pt-4 text-sm leading-relaxed text-[#4a2b3b]">
                {card.back}
                <div className="mt-2 text-xs text-[#9e7a8c]">
                  <Cited text={card.source} lectureId={card.lectureId} />
                </div>
              </div>
            ) : (
              <div className="mt-6 text-xs font-semibold text-brand-500">Tap card to flip ✨</div>
            )}
          </button>
          {flipped && iv && (
            <div className="grid grid-cols-4 gap-2">
              {(["again", "hard", "good", "easy"] as Grade[]).map((g) => (
                <button
                  key={g}
                  onClick={() => grade(g)}
                  className={`rounded-2xl py-2.5 text-sm font-bold capitalize transition ${
                    g === "again"
                      ? "bg-rose-100 text-rose-700 hover:bg-rose-200"
                      : g === "hard"
                        ? "bg-amber-100 text-amber-800 hover:bg-amber-200"
                        : g === "good"
                          ? "bg-brand-100 text-brand-700 hover:bg-brand-200"
                          : "bg-lavender-100 text-lavender-700 hover:bg-lavender-200"
                  }`}
                >
                  {g}
                  {!cram && <div className="text-xs font-normal opacity-80">{iv[g]}</div>}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
