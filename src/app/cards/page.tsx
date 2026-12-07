"use client";
import Flashcards from "@/components/Flashcards";
import { SourceProvider } from "@/components/Source";

export default function AllCards() {
  return (
    <SourceProvider>
      <div className="mb-5">
        <h1 className="text-2xl font-extrabold text-brand-900">🎀 Nursing Flashcards</h1>
        <p className="text-sm text-[#6b4658]">
          Meds, lab ranges, and clinical red flags from every lecture — scheduled with spaced repetition so nothing slips before exam day.
        </p>
      </div>
      <Flashcards />
    </SourceProvider>
  );
}
