"use client";
import StudyBear from "@/components/StudyBear";
import Link from "next/link";
import { RotateCw } from "lucide-react";
import { StudyToy } from "./StudyArt";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type Card } from "@/lib/db";
import { generateCards, generateCardsForLectures } from "@/lib/client";
import { runJob, useJob } from "@/lib/jobs";
import { schedule, previewIntervals, type Grade } from "@/lib/study";
import { recordStudyActivity, useStudentProfile } from "@/lib/plans";
import UpgradeModal from "./UpgradeModal";
import { Cited, SlidePicture } from "./Source";
import CardExplain from "./CardExplain";
import { AutoSaveText, CardDialog, Highlightable } from "./StudyNotes";

/** One lecture (lectureId), a set of lectures such as a class folder (lectureIds), or every card. */
export default function Flashcards({ lectureId, lectureIds, title = "Flashcards", href = "/cards" }: { lectureId?: string; lectureIds?: string[]; title?: string; href?: string }) {
  const { isPro } = useStudentProfile();
  const [upgradeOpen, setUpgradeOpen] = useState(false);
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
  // The cards are written in the background, so leaving this page and coming back still shows the right thing.
  const jobKey = `cards:${lectureId ?? idsKey ?? ""}`;
  const { busy, error: err } = useJob(jobKey);
  const [cramIdx, setCramIdx] = useState(0);
  const [editing, setEditing] = useState<Card | null>(null);
  const [making, setMaking] = useState(false);
  const [anki, setAnki] = useState<"" | "busy" | "failed">("");
  // Tapping the words flips the card too, unless she is selecting them to highlight.
  const flip = () => {
    if (window.getSelection()?.isCollapsed !== false) setFlipped(!flipped);
  };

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
    await runJob({ key: jobKey, title, doing: "Making new flashcards", done: "Your new flashcards are ready", href, estimateMs: 45_000 }, () =>
      lectureId ? generateCards(lectureId, 20) : generateCardsForLectures(lectureIds!, 20),
    );
  };

  const toAnki = async () => {
    setAnki("busy");
    try {
      const lecture = await db.lectures.get(lectureId!);
      const { downloadAnkiDeck } = await import("@/lib/anki");
      await downloadAnkiDeck(lecture!, cards);
      setAnki("");
    } catch (e) {
      console.warn("Couldn't make the Anki deck", e);
      setAnki("failed");
    }
  };

  if (!cards.length) {
    return (
      <section className="card-cute mx-auto max-w-2xl rounded-3xl px-6 py-12 text-center">
        <StudyBear reading className="mx-auto mb-4 w-44" />
        <h2 className="text-2xl">No flashcards yet</h2>
        <p className="mt-2 text-sm text-ink-soft">
          {canMake ? "Create a deck from your lecture material." : "Choose a lecture in your library to start a deck."}
        </p>
        {canMake ? (
          <button onClick={more} disabled={busy} className="btn-pink mt-5 rounded-full px-6 py-3 text-sm">
            {busy ? "Making cards…" : "Create flashcards"}
          </button>
        ) : (
          <Link href="/library" className="btn-pink mt-5 inline-block rounded-full px-6 py-3 text-sm">Open library</Link>
        )}
        {err && <p role="alert" className="mt-3 text-sm text-rose-600">{err}</p>}
      </section>
    );
  }

  // Where a card she writes goes: this lecture, or the one the current card came from.
  const newCardLecture = lectureId ?? card?.lectureId ?? cards[0]?.lectureId;
  const iv = card ? previewIntervals(card) : null;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-brand-100 px-3 py-0.5 text-xs font-bold text-brand-700">{due.length} due</span>
        <span className="text-xs text-ink-mute">· {cards.length} total cards</span>
        <div className="ml-auto flex flex-wrap gap-2">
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
          {newCardLecture && (
            <button onClick={() => setMaking(true)} className="rounded-full btn-soft px-3.5 py-1 text-xs font-bold text-ink">
              + My own card
            </button>
          )}
          {lectureId && (
            <button onClick={() => void toAnki()} disabled={anki === "busy"} className="rounded-full btn-soft px-3.5 py-1 text-xs font-bold text-ink disabled:opacity-50">
              {anki === "busy" ? "Packing your deck…" : "Download for Anki"}
            </button>
          )}
          {canMake && (
            <button
              onClick={() => (isPro ? void more() : setUpgradeOpen(true))}
              disabled={busy}
              className="rounded-full btn-soft px-3.5 py-1 text-xs font-bold text-ink disabled:opacity-50"
            >
              {busy ? "Making…" : isPro ? "+20 AI cards" : "+20 AI cards 🔒"}
            </button>
          )}
        </div>
      </div>
      {err && <p className="text-sm text-rose-600">{err}</p>}
      {anki === "failed" && <p role="alert" className="text-sm text-rose-600">The Anki deck couldn&apos;t be made. Check your connection and try again.</p>}

      {browse ? (
        <div className="card-cute divide-y divide-brand-100 rounded-3xl">
          {cards.map((c) => (
            <div key={c.id} className="grid gap-1 p-4 text-sm sm:grid-cols-2 sm:gap-4">
              <div className="font-bold text-brand-900">{c.front}</div>
              <div className="text-ink">
                {c.back} <span className="text-xs text-ink-mute">(<Cited text={c.source} lectureId={c.lectureId} />)</span>
                {c.note && <p className="mt-1.5 rounded-xl bg-butter px-3 py-1.5 text-xs">📝 {c.note}</p>}
                <button onClick={() => setEditing(c)} className="mt-1 block text-xs font-bold text-brand-700 hover:underline">Edit</button>
              </div>
            </div>
          ))}
        </div>
      ) : !card || !queue.length ? (
        <div className="card-cute rounded-3xl p-8 text-center">
          <StudyBear className="mx-auto w-36" />
          <p className="mt-2 font-extrabold text-brand-900">All caught up, Future RN!</p>
          <p className="text-sm text-ink-soft">
            Come back later for due cards, or tap Cram all to review everything before exam day.
          </p>
        </div>
      ) : (
        <>
          <Highlightable key={card.lectureId} lectureId={card.lectureId} from="Flashcards">
          <div className="card-cute review-card relative flex w-full flex-col items-center justify-center rounded-[2rem] px-6 py-9 text-center">
            <button
              className="absolute inset-0 rounded-[inherit]"
              aria-label={flipped ? "Hide answer" : "Flip card"}
              aria-pressed={flipped}
              onClick={() => setFlipped(!flipped)}
            />
            <StudyToy name={flipped ? "quiz" : "cards"} size={65} />
            <div className="mb-4 mt-3 rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-700">
              {card.topic}
            </div>
            <div onClick={flip} className="relative max-w-xl cursor-pointer select-text whitespace-pre-line font-display text-2xl font-semibold leading-snug text-ink">{card.front}</div>
            {flipped ? (
              <div className="mt-5 w-full rounded-[1.2rem] bg-brand-50 px-5 py-4 text-[15px] leading-relaxed text-ink">
                <div onClick={flip} className="relative cursor-pointer select-text whitespace-pre-line">{card.back}</div>
                <div className="relative mx-auto mt-2 w-fit text-xs text-ink-mute">
                  <Cited text={card.source} lectureId={card.lectureId} />
                </div>
                {!card.mine && <div className="relative mt-3"><SlidePicture key={card.id} lectureId={card.lectureId} source={card.source} /></div>}
              </div>
            ) : (
              <div className="mt-7 flex items-center gap-2 text-sm font-semibold text-brand-700"><RotateCw size={16} /> Tap card to flip</div>
            )}
          </div>
          </Highlightable>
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
          {flipped && <CardExplain key={card.id} card={card} />}
          {flipped && (
            <div className="card-cute rounded-3xl p-4">
              <AutoSaveText
                key={card.id}
                value={card.note ?? ""}
                save={(note) => db.cards.update(card.id, { note })}
                label="Your note on this card"
                placeholder="A memory trick, what your professor said…"
                className="h-20 resize-y"
              />
              <button onClick={() => setEditing(card)} className="mt-2 text-xs font-bold text-brand-700 hover:underline">Edit this card</button>
            </div>
          )}
        </>
      )}
      {upgradeOpen && <UpgradeModal feature="more_cards" onClose={() => setUpgradeOpen(false)} />}
      {editing && <CardDialog lectureId={editing.lectureId} card={editing} onClose={() => setEditing(null)} />}
      {making && newCardLecture && <CardDialog lectureId={newCardLecture} onClose={() => setMaking(false)} />}
    </div>
  );
}
