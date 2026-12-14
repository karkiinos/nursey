"use client";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import Flashcards from "@/components/Flashcards";
import { SourceProvider } from "@/components/Source";

export default function AllCards() {
  // "" = every card, "f:<id>" = one class folder, "l:<id>" = one lecture
  const [scope, setScope] = useState("");
  const folders = useLiveQuery(() => db.folders.orderBy("createdAt").toArray(), []);
  const lectures = useLiveQuery(() => db.lectures.orderBy("createdAt").reverse().toArray(), []);

  const folderLectureIds = scope.startsWith("f:") ? (lectures || []).filter((l) => l.folderId === scope.slice(2)).map((l) => l.id) : undefined;
  const lectureId = scope.startsWith("l:") ? scope.slice(2) : undefined;

  return (
    <SourceProvider>
      <div className="page-intro mx-auto flex max-w-2xl flex-wrap items-end justify-between gap-3">
        <div className="max-w-sm">
          <h1>Flashcards</h1>
          <p className="text-sm text-ink-soft">
            Review meds, lab ranges and clinical red flags with spaced repetition.
          </p>
        </div>
        {!!lectures?.length && <label className="block w-full sm:w-72">
          <span className="text-xs font-bold text-ink-soft">Show cards from</span>
          <select value={scope} onChange={(e) => setScope(e.target.value)} className="mt-1 w-full px-3 py-2 text-sm font-bold">
            <option value="">All lectures</option>
            {!!folders?.length && (
              <optgroup label="Class folders">
                {folders.map((f) => (
                  <option key={f.id} value={`f:${f.id}`}>📁 {f.name}</option>
                ))}
              </optgroup>
            )}
            {!!lectures?.length && (
              <optgroup label="Lectures">
                {lectures.map((l) => (
                  <option key={l.id} value={`l:${l.id}`}>{l.title}</option>
                ))}
              </optgroup>
            )}
          </select>
        </label>}
      </div>
      <Flashcards key={scope} lectureId={lectureId} lectureIds={folderLectureIds} />
    </SourceProvider>
  );
}
