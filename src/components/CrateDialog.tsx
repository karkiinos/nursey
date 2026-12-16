"use client";

import { useEffect, useRef, useState } from "react";
import BearItem from "@/components/BearItem";
import StudyDialog from "@/components/StudyDialog";
import { ITEMS, itemById, RARITIES } from "@/lib/bear";
import { dressBear, rollCrate, useBear } from "@/lib/useBear";

const WINNER = 30; // where the prize sits on the strip
const SHAKE_MS = 1100;
const SPIN_MS = 4300;

/** The daily crate: it shakes, opens, the items roll past, and one is yours. */
export default function CrateDialog({ onClose }: { onClose: () => void }) {
  const { bear } = useBear();
  const [stage, setStage] = useState<"shake" | "roll" | "won">("shake");
  const [strip, setStrip] = useState<string[]>([]);
  const [error, setError] = useState("");
  const started = useRef(false);
  const keep = useRef<(() => void) | null>(null);
  const prize = strip[WINNER] ? itemById(strip[WINNER]) : undefined;

  useEffect(() => {
    if (started.current) return; // one crate, even when React runs this twice in development
    started.current = true;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const shown = new Promise((r) => setTimeout(r, calm ? 0 : SHAKE_MS));
    rollCrate()
      .then(async (result) => {
        keep.current = result.keep;
        await shown;
        const pool = ITEMS.filter((i) => i.rarity !== "starter").map((i) => i.id as string);
        const random: string[] = [];
        while (random.length < WINNER + 5) {
          const next = pool[Math.floor(Math.random() * pool.length)];
          if (next !== random[random.length - 1]) random.push(next);
        }
        random[WINNER] = result.prize;
        setStrip(random);
        setStage(calm ? "won" : "roll");
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    if (stage !== "roll") return;
    const t = setTimeout(() => setStage("won"), SPIN_MS + 350);
    return () => clearTimeout(t);
  }, [stage]);

  // The prize joins the closet once it has been revealed, or if she closes the window early.
  useEffect(() => {
    if (stage === "won") keep.current?.();
  }, [stage]);
  const close = () => {
    keep.current?.();
    onClose();
  };

  return (
    <StudyDialog label="Daily crate" onClose={close}>
      <div className="card-cute crate-dialog">
        {error ? (
          <>
            <p role="alert" className="text-base font-semibold text-ink">{error}</p>
            <button type="button" onClick={close} className="btn-soft mt-5 rounded-full px-6 py-2.5 text-sm font-bold">Close</button>
          </>
        ) : stage === "won" && prize ? (
          <div className="crate-won">
            <div className={`crate-prize ${prize.rarity}`}>
              <BearItem id={prize.id} />
            </div>
            <div role="status">
              <span className={`rarity ${prize.rarity}`}>{RARITIES[prize.rarity].label}</span>
              <h2 className="font-display mt-2 text-2xl font-extrabold text-ink">{prize.name}</h2>
            </div>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                className="btn-pink rounded-full px-6 py-2.5 text-sm font-bold"
                onClick={() => {
                  keep.current?.();
                  dressBear({ wear: { ...bear.wear, [prize.slot]: prize.id } });
                  onClose();
                }}
              >
                Wear it now
              </button>
              <button type="button" className="btn-soft rounded-full px-5 py-2.5 text-sm font-bold" onClick={close}>
                Save for later
              </button>
            </div>
          </div>
        ) : (
          <>
            <h2 className="font-display text-xl font-extrabold text-ink">{stage === "shake" ? "Opening your crate…" : "What will it be?"}</h2>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={stage === "shake" ? "/bear/crate-closed.webp" : "/bear/crate-open.webp"}
              alt=""
              width={480}
              height={480}
              className={`crate-picture ${stage}`}
            />
            <div className="crate-window" aria-hidden>
              {stage === "roll" && (
                <div className="crate-strip" style={{ animationDuration: `${SPIN_MS}ms` }}>
                  {strip.map((id, i) => (
                    <span key={i} className={itemById(id)!.rarity}>
                      <BearItem id={id} />
                    </span>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </StudyDialog>
  );
}
