"use client";

import { use } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import AnatomyLesson from "@/components/AnatomyLesson";
import { MIXES, SETS } from "@/lib/anatomy";

export default function VisualSetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const set = [...SETS, ...MIXES].find((s) => s.id === id);

  return (
    <div className="visual">
      <Link href="/visual" className="mb-4 inline-flex items-center gap-1.5 text-sm font-bold text-ink-soft hover:text-brand-700">
        <ArrowLeft size={16} aria-hidden /> Visual study
      </Link>
      {set ? (
        <AnatomyLesson key={id} set={set} />
      ) : (
        <div className="card-cute rounded-3xl p-8 text-center">
          <h1 className="font-display text-2xl font-extrabold text-ink">That lesson doesn&apos;t exist</h1>
          <p className="mt-2 text-ink-soft">Pick another one from Visual study.</p>
        </div>
      )}
    </div>
  );
}
