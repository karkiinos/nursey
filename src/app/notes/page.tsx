"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronDown } from "lucide-react";
import StudyBear from "@/components/StudyBear";
import { StudyToy } from "@/components/StudyArt";
import { MyNotes } from "@/components/StudyNotes";
import { db, type Lecture } from "@/lib/db";

export default function NotesPage() {
  return (
    <Suspense>
      <Notes />
    </Suspense>
  );
}

const highlightCount = (l: Lecture) => l.highlights?.length ?? 0;

/** Every lecture's notes and highlights in one place. */
function Notes() {
  const search = useSearchParams();
  const [open, setOpen] = useState(() => search.get("lecture") ?? "");
  const lectures = useLiveQuery(() => db.lectures.orderBy("createdAt").reverse().toArray(), []);
  if (!lectures) return null;

  return (
    <div className="mx-auto max-w-4xl">
      <div className="page-intro">
        <h1>My notes</h1>
        <p className="text-ink-soft">Everything you highlight and write, sorted by lecture.</p>
      </div>
      {!lectures.length ? (
        <div className="card-cute rounded-3xl px-6 py-10 text-center">
          <StudyBear reading className="mx-auto w-36" />
          <h2 className="mt-4 text-2xl text-ink">No notes yet</h2>
          <p className="mt-2 text-sm text-ink-soft">Upload a lecture, then select any words in it and tap Highlight.</p>
          <Link href="/upload" className="btn-pink mt-5 inline-block rounded-full px-6 py-2.5 text-sm font-bold">Upload lecture</Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {lectures.map((l) => {
            const n = highlightCount(l);
            const has = [n ? `${n} highlight${n === 1 ? "" : "s"}` : "", l.myNotes?.trim() ? "Written notes" : ""].filter(Boolean).join(" · ");
            const on = open === l.id;
            return (
              <li key={l.id}>
                <div className="card-cute rounded-3xl">
                  <button onClick={() => setOpen(on ? "" : l.id)} aria-expanded={on} className="flex w-full items-center gap-3 p-5 text-left">
                    <StudyToy name="notes" size={45} />
                    <span className="min-w-0 flex-1">
                      <strong className="block leading-snug text-ink">{l.title}</strong>
                      <span className="mt-1 block text-xs text-ink-soft">{has || "Nothing here yet"}</span>
                    </span>
                    <ChevronDown size={20} className={`shrink-0 text-brand-600 transition-transform ${on ? "rotate-180" : ""}`} />
                  </button>
                </div>
                {on && (
                  <div className="mb-6 mt-3">
                    <MyNotes lecture={l} />
                    <Link href={`/lecture/${l.id}`} className="mt-3 inline-block text-sm font-bold text-brand-700 hover:underline">Open this lecture</Link>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
