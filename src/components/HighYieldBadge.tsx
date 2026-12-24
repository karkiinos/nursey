"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type Question } from "@/lib/db";
import { isHighYield } from "@/lib/highYield";

/** Shown on questions that test one of the study guide's "High-yield exam points". */
export default function HighYieldBadge({ question }: { question: Question }) {
  const guide = useLiveQuery(async () => (await db.lectures.get(question.lectureId))?.guide, [question.lectureId]);
  if (!isHighYield(question, guide)) return null;
  return (
    <span title="This is one of the high-yield exam points in your study guide" className="inline-block rounded-full border-[1.5px] border-line bg-butter px-3 py-1 text-xs font-extrabold text-ink">
      ⭐ High yield
    </span>
  );
}
