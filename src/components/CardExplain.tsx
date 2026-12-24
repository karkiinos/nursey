"use client";
import { useEffect, useRef, useState } from "react";
import { db, type Card } from "@/lib/db";
import { askTutor } from "@/lib/client";
import { useStudentProfile } from "@/lib/plans";
import { Md } from "./Source";
import UpgradeModal from "./UpgradeModal";

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);
const question = (c: Card) => `The student is reviewing this flashcard and wants it explained.

FRONT: ${cut(c.front, 600)}
BACK: ${cut(c.back, 900)}

In at most 120 words, explain WHY the back is the answer, so it makes sense instead of being memorized: the cause, what the nurse sees, what the nurse does. End with one short way to remember it. Cite the slide. Don't repeat the card word for word and don't ask a question back.`;

/** "Explain this": the tutor says why a flashcard's answer is the answer. Saved on the card, so it is only paid for once. */
export default function CardExplain({ card }: { card: Card }) {
  const { isPro } = useStudentProfile();
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);

  const explain = async () => {
    if (!isPro) return setUpgradeOpen(true);
    setError("");
    setText("");
    try {
      const lecture = await db.lectures.get(card.lectureId);
      if (!lecture?.notes) throw new Error("This card's lecture isn't on this device, so it can't be explained.");
      const answer = await askTutor(lecture.notes, question(card), (t) => here.current && setText(t));
      await db.cards.update(card.id, { explain: answer });
    } catch (e) {
      if (here.current) setError((e as Error).message);
    }
    if (here.current) setText(null);
  };

  const shown = text ?? card.explain;
  return (
    <div>
      {shown !== undefined ? (
        <div className="rounded-2xl bg-lilac p-4 text-sm text-ink" aria-live="polite">
          <div className="mb-1 font-bold">Why this is the answer</div>
          {shown ? <Md lectureId={card.lectureId}>{shown}</Md> : <span className="text-ink-soft">Checking your slides…</span>}
        </div>
      ) : (
        <button onClick={() => void explain()} className="btn-soft w-full rounded-2xl py-2.5 text-sm font-bold text-ink">
          Explain this card{!isPro && " 🔒"}
        </button>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-rose-600">{error}</p>}
      {upgradeOpen && <UpgradeModal feature="tutor_limit" onClose={() => setUpgradeOpen(false)} />}
    </div>
  );
}
