"use client";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { makeCover } from "@/lib/slides";
import { StudyToy } from "./StudyArt";

/** The lecture's first page as a small picture, or the usual notes icon when there isn't one. */
export default function LectureCover({ lectureId, ready }: { lectureId: string; ready: boolean }) {
  // "none" = not made yet (undefined means still looking).
  const cover = useLiveQuery(async () => (await db.covers.get(lectureId)) ?? "none", [lectureId]);
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (cover === "none" && ready) void makeCover(lectureId);
  }, [cover, ready, lectureId]);
  const blob = cover && cover !== "none" ? cover.blob : null;
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => {
      setUrl("");
      URL.revokeObjectURL(u);
    };
  }, [blob]);
  if (!url) return <span className="grid h-14 w-[4.5rem] shrink-0 place-items-center"><StudyToy name="notes" size={45} /></span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" className="h-14 w-[4.5rem] shrink-0 rounded-xl border border-line bg-white object-cover object-top" />;
}
