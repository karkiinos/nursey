"use client";

import { useState } from "react";
import { Check, Lock } from "lucide-react";
import BearItem from "@/components/BearItem";
import CrateDialog from "@/components/CrateDialog";
import StudyBear from "@/components/StudyBear";
import { FURS, ITEMS, itemsLeft, RARITIES, SHIRTS, SLOTS, type Item, type Slot } from "@/lib/bear";
import { dressBear, useBear } from "@/lib/useBear";

export default function ClosetPage() {
  const { bear, loaded, failed, crateReady } = useBear();
  const [tab, setTab] = useState<Slot | "colours">("hat");
  const [opening, setOpening] = useState(false);
  const left = itemsLeft(bear.owned);

  const toggle = (item: Item) => {
    const wear = { ...bear.wear };
    if (wear[item.slot] === item.id) delete wear[item.slot];
    else wear[item.slot] = item.id;
    dressBear({ wear });
  };

  return (
    <div className="space-y-5">
      <div className="page-intro">
        <h1 className="font-display text-2xl font-extrabold text-ink sm:text-3xl">My bear</h1>
        <p className="mt-0.5 text-sm text-ink-soft">Open a crate every day and dress up your study buddy.</p>
      </div>

      <div className="closet">
        <section className="card-cute closet-bear" aria-label="Your bear">
          <StudyBear spin />
          <p className="text-xs text-ink-mute">Drag to turn · tap to play</p>
        </section>

        <div className="min-w-0 space-y-5">
          <section className="card-cute closet-crate">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={crateReady ? "/bear/crate-closed.webp" : "/bear/crate-open.webp"} alt="" width={480} height={480} className={crateReady ? "ready" : ""} />
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-xl font-extrabold text-ink">Daily crate</h2>
              <p className="mt-1 text-sm text-ink-soft">
                {failed
                  ? "Couldn't load your bear. Check your connection and refresh the page."
                  : !loaded
                    ? "Checking today's crate…"
                    : left === 0
                      ? "You've collected everything. Amazing!"
                      : crateReady
                        ? "Today's crate is ready. You'll always get something new."
                        : "You've opened today's crate. Your next one is ready tomorrow."}
              </p>
              <button type="button" disabled={!crateReady} onClick={() => setOpening(true)} className="btn-pink mt-3 rounded-full px-6 py-2.5 text-sm font-bold disabled:opacity-50">
                {crateReady || !loaded ? "Open crate" : left === 0 ? "All collected" : "Opened today"}
              </button>
              <p className="mt-3 text-xs text-ink-mute">
                Common {RARITIES.common.chance}% · Rare {RARITIES.rare.chance}% · Super rare {RARITIES.super.chance}%
              </p>
            </div>
          </section>

          <section className="card-cute closet-items">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-extrabold text-ink">Closet</h2>
              <span className="text-sm font-semibold text-ink-soft">{bear.owned.length} of {ITEMS.length} collected</span>
            </div>
            <div className="closet-tabs" role="group" aria-label="What to change">
              {[...SLOTS, { id: "colours" as const, label: "Colours" }].map((s) => (
                <button key={s.id} type="button" aria-pressed={tab === s.id} onClick={() => setTab(s.id)}>
                  {s.label}
                </button>
              ))}
            </div>

            {tab === "colours" ? (
              <div className="space-y-5">
                <Swatches title="Fur" colours={FURS} value={bear.fur} pick={(fur) => dressBear({ fur })} />
                <Swatches title="Shirt" colours={SHIRTS} value={bear.shirt} pick={(shirt) => dressBear({ shirt })} auto />
              </div>
            ) : (
              <div className="closet-grid">
                {ITEMS.filter((i) => i.slot === tab).map((item) => {
                  const has = bear.owned.includes(item.id);
                  const on = bear.wear[item.slot] === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!has}
                      aria-pressed={has ? on : undefined}
                      onClick={() => toggle(item)}
                      className={`closet-item ${has ? "" : "locked"}`}
                    >
                      <BearItem id={item.id} />
                      <strong>{item.name}</strong>
                      <small className={`rarity ${item.rarity}`}>{RARITIES[item.rarity].label}</small>
                      {on && <i className="mark"><Check size={14} strokeWidth={3} aria-label="Wearing" /></i>}
                      {!has && <i className="mark"><Lock size={13} aria-label="Not found yet" /></i>}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {opening && <CrateDialog onClose={() => setOpening(false)} />}
    </div>
  );
}

function Swatches({
  title,
  colours,
  value,
  pick,
  auto = false,
}: {
  title: string;
  colours: typeof FURS;
  value: string | null;
  pick: (id: string) => void;
  auto?: boolean;
}) {
  return (
    <div>
      <h3 className="text-sm font-bold text-ink">{title}</h3>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {auto && (
          <button type="button" className="closet-swatch" aria-pressed={value === null} onClick={() => dressBear({ shirt: null })}>
            <span style={{ background: "linear-gradient(135deg, #a9c8fa 50%, #ffb3d1 50%)" }} />
            Match app theme
          </button>
        )}
        {colours.map((c) => (
          <button key={c.id} type="button" className="closet-swatch" aria-pressed={value === c.id} onClick={() => pick(c.id)}>
            <span style={{ background: `linear-gradient(135deg, ${c.main} 60%, ${c.second} 60%)` }} />
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}
