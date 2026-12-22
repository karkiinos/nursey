"use client";

import AnatomyStage from "./AnatomyStage";
import { DEMO } from "@/lib/anatomy";

/** The home page's taste of the anatomy test. In its own file so the page only downloads it when someone plays. */
export default function AnatomyDemo({ onClose }: { onClose: () => void }) {
  return <AnatomyStage set={DEMO} mode="type" onClose={onClose} />;
}
