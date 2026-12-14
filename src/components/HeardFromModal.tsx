"use client";
import StudyDialog from "@/components/StudyDialog";
import StudyBear from "@/components/StudyBear";
import { useStudentProfile } from "@/lib/plans";

// One-tap "where did you hear about us" question, shown once after sign-up.
// Tells us which short-form channel actually brings students in.
export const HEARD_FROM_OPTIONS = [
  "TikTok",
  "Instagram",
  "YouTube",
  "Facebook",
  "Google search",
  "Friend or classmate",
  "Professor or school",
  "Reddit",
  "Other",
] as const;

export default function HeardFromModal() {
  const { profile, hydrated, update } = useStudentProfile();
  if (!hydrated || !profile.signedIn || profile.heardFrom) return null;

  const answer = (v: string) => update({ heardFrom: v });

  return (
    <StudyDialog label="Where did you hear about Nursely?" onClose={() => answer("skipped")}>
      <div className="card-cute w-full max-w-md rounded-[1.75rem] bg-white p-7">
        <StudyBear className="mx-auto mb-3 w-24" />
        <h2 id="heard-from-title" className="mt-2 text-center text-2xl text-ink">
          Where did you hear about Nursely?
        </h2>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {HEARD_FROM_OPTIONS.map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => answer(o)}
              className="rounded-full border-[1.5px] border-line bg-white px-4 py-2 text-sm font-extrabold text-ink transition hover:bg-brand-100"
            >
              {o}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => answer("skipped")} className="mx-auto mt-5 block text-sm font-bold text-ink-mute hover:text-ink">
          Skip
        </button>
      </div>
    </StudyDialog>
  );
}
