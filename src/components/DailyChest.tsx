"use client";

import { useEffect, useState } from "react";
import ChestDialog from "@/components/ChestDialog";
import { localDay } from "@/lib/dates";
import { useStudentProfile } from "@/lib/plans";
import { useBear } from "@/lib/useBear";

const SHOWN = "nursely_chest_shown";
/** Only where she arrives, never over a lecture, quiz or test. */
const PAGES = ["/calendar", "/library"];

/** Pops the daily chest up by itself on the first visit of the day. */
export default function DailyChest({ path }: { path: string }) {
  const { chestReady } = useBear();
  const { profile, hydrated, isPro } = useStudentProfile();
  const [open, setOpen] = useState(false);
  // New students answer "Where did you hear about Nursely?" first.
  const ready = isPro && chestReady && hydrated && PAGES.includes(path) && !(profile.signedIn && !profile.heardFrom);

  useEffect(() => {
    if (!ready || open) return;
    const timer = setTimeout(() => {
      // Something else is open already: leave it alone.
      if (document.querySelector("dialog[open]")) return;
      try {
        if (localStorage.getItem(SHOWN) === localDay()) return;
        localStorage.setItem(SHOWN, localDay());
      } catch {
        return; // It can't be remembered, so it would pop up on every page. The closet still has it.
      }
      setOpen(true);
    }, 700);
    return () => clearTimeout(timer);
  }, [ready, open]);

  return open ? <ChestDialog onClose={() => setOpen(false)} /> : null;
}
