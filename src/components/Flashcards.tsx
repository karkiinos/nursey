"use client";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type Card } from "@/lib/db";
import { generateCards, generateCardsForLectures } from "@/lib/client";
import { schedule, previewIntervals, type Grade } from "@/lib/study";
import { recordStudyActivity } from "@/lib/plans";
import { Cited } from "./Source";

/** One lecture (lectureId), a set of lectures such as a class folder (lectureIds), or every card. */
export default function Flashcards({ lectureId, lectureIds }: { lectureId?: string; lectureIds?: string[] }) {
  const idsKey = lectureIds?.join(",");
  const cards = useLiveQuery(
    () =>
      lectureId
        ? db.cards.where({ lectureId }).toArray()
        : lectureIds
          ? db.cards.where("lectureId").anyOf(lectureIds).toArray()
          : db.cards.toArray(),
    [lectureId, idsKey],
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

  const canMake = !!lectureId || !!lectureIds?.length;
  const more = async () => {
    if (!canMake) return;
    setBusy(true);
    setErr("");
    try {
      if (lectureId) await generateCards(lectureId, 20);
      else await generateCardsForLectures(lectureIds!, 20);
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
        <span className="text-xs text-ink-mute">· {cards.length} total cards</span>
        <div className="ml-auto flex gap-2">
          <button
            onClick={() => { setCram(!cram); setFlipped(false); }}
            className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
              cram ? "bg-ink text-white" : "border border-brand-200 bg-white text-brand-700 hover:bg-brand-50"
            }`}
          >
            {cram ? "Cram mode on ✨" : "Cram all"}
          </button>
          <button
            onClick={() => setBrowse(!browse)}
            className="rounded-full btn-soft px-3.5 py-1 text-xs font-bold text-ink"
          >
            {browse ? "Study" : "Browse"}
          </button>
          {canMake && (
            <button
              onClick={more}
              disabled={busy}
              className="rounded-full btn-soft px-3.5 py-1 text-xs font-bold text-ink disabled:opacity-50"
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
              <div className="text-ink">
                {c.back} <span className="text-xs text-ink-mute">(<Cited text={c.source} lectureId={c.lectureId} />)</span>
              </div>
            </div>
          ))}
        </div>
      ) : !card || !queue.length ? (
        <div className="card-cute rounded-3xl p-8 text-center">
          <div className="text-4xl">🎉💗</div>
          <p className="mt-2 font-extrabold text-brand-900">All caught up, Future RN!</p>
          <p className="text-sm text-ink-soft">
            {cards.length ? "Come back later for due cards, or tap Cram all to review everything before exam day." : "No flashcards yet."}
          </p>
        </div>
      ) : (
        <>
          {/* A div, not a <button>: the slide citation inside is itself a button. */}
          <div
            role="button"
            tabIndex={0}
            aria-pressed={flipped}
            onClick={() => setFlipped(!flipped)}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget) return;
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setFlipped(!flipped);
              }
            }}
            className={`card-cute flex min-h-64 w-full cursor-pointer flex-col items-center justify-center rounded-[2rem] p-8 text-center ${flipped ? "pastel-mint" : "pastel-lav"}`}
          >
            <div className="mb-3 rounded-full border-[1.5px] border-line bg-white px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-ink">
              {card.topic}
            </div>
            <div className="font-display text-xl font-semibold leading-snug text-ink">{card.front}</div>
            {flipped ? (
              <div className="mt-5 w-full rounded-[1.2rem] bg-white px-5 py-4 text-[15px] leading-relaxed text-ink">
                {card.back}
                <div className="mt-2 text-xs text-ink-mute" onClick={(e) => e.stopPropagation()}>
                  <Cited text={card.source} lectureId={card.lectureId} />
                </div>
              </div>
            ) : (
              <div className="mt-6 text-xs font-semibold text-brand-500">Tap card to flip ✨</div>
            )}
          </div>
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
