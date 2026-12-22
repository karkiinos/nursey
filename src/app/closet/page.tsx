"use client";

import { useState } from "react";
import { Check, Lock } from "lucide-react";
import BearItem from "@/components/BearItem";
import ChestDialog, { Week } from "@/components/ChestDialog";
import Coin from "@/components/Coin";
import StudyBear from "@/components/StudyBear";
import StudyDialog from "@/components/StudyDialog";
import { CHESTS, FURS, ITEMS, isGolden, RARITIES, RARITY_ORDER, SHIRTS, SLOTS, type Item, type Odds, type Slot } from "@/lib/bear";
import { sounds } from "@/lib/sound";
import { buyForBear, dressBear, useBear } from "@/lib/useBear";

const oddsText = (odds: Odds[]) => odds.map((o) => `${"coins" in o ? `${o.coins} coins` : RARITIES[o.rarity].label} ${o.chance}%`).join(" · ");
/** Commons first, legendaries last. */
const byRarity = (a: Item, b: Item) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity);

export default function ClosetPage() {
  const { bear, loaded, failed, chestReady, streak } = useBear();
  const [tab, setTab] = useState<Slot | "colours">("hat");
  const [opening, setOpening] = useState(false);
  const [buying, setBuying] = useState<Item | null>(null);
  const golden = isGolden(streak);

  const toggle = (item: Item) => {
    const wear = { ...bear.wear };
    if (wear[item.slot] === item.id) delete wear[item.slot];
    else wear[item.slot] = item.id;
    dressBear({ wear });
  };

  return (
    <div className="space-y-5">
      <div className="page-intro">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-2xl font-extrabold text-ink sm:text-3xl">My bear</h1>
          <span className="coin-purse"><Coin size={22} /> {bear.coins} <small>coins</small></span>
        </div>
        <p className="mt-0.5 text-sm text-ink-soft">Open a chest every day, collect coins and dress up your study buddy.</p>
      </div>

      <div className="closet">
        <section className="card-cute closet-bear" aria-label="Your bear">
          <StudyBear spin />
          <p className="text-xs text-ink-mute">Drag to turn · tap to play</p>
        </section>

        <div className="min-w-0 space-y-5">
          <section className="card-cute closet-crate">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={golden ? "/bear/chest-golden.webp" : "/bear/chest-closed.webp"} alt="" width={480} height={480} className={chestReady ? "ready" : "used"} />
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-xl font-extrabold text-ink">{golden ? "Golden chest" : "Daily chest"}</h2>
              <p className="mt-1 text-sm text-ink-soft">
                {failed
                  ? "Couldn't load your bear. Check your connection and refresh the page."
                  : !loaded
                    ? "Checking today's chest…"
                    : chestReady
                      ? "Today's chest is ready. Seven days in a row gets you a golden one."
                      : "You've opened today's chest. Your next one is ready tomorrow."}
              </p>
              <button type="button" disabled={!chestReady} onClick={() => setOpening(true)} className="btn-pink mt-3 rounded-full px-6 py-2.5 text-sm font-bold disabled:opacity-50">
                {chestReady || !loaded ? "Open chest" : "Opened today"}
              </button>
            </div>
            <div className="closet-week">
              <Week streak={streak} />
              <details>
                <summary>What&apos;s inside?</summary>
                <p><strong>Daily:</strong> {oddsText(CHESTS.daily)}</p>
                <p><strong>Golden:</strong> {oddsText(CHESTS.golden)}</p>
                <p>Something you already have turns into coins. Chests are free, and coins can only be earned.</p>
              </details>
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
                {(ITEMS as readonly Item[]).filter((i) => i.slot === tab).sort(byRarity).map((item) => {
                  const has = bear.owned.includes(item.id);
                  const on = bear.wear[item.slot] === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!loaded}
                      aria-pressed={has ? on : undefined}
                      onClick={() => (has ? toggle(item) : setBuying(item))}
                      className={`closet-item ${item.rarity} ${has ? "" : "locked"}`}
                    >
                      <BearItem id={item.id} />
                      <strong>{item.name}</strong>
                      <small className={`rarity ${item.rarity}`}>{RARITIES[item.rarity].label}</small>
                      {on && <i className="mark"><Check size={14} strokeWidth={3} aria-label="Wearing" /></i>}
                      {!has && <i className="mark"><Lock size={13} aria-label="Not yours yet" /></i>}
                      {!has && <span className="price"><Coin size={16} /> {RARITIES[item.rarity].price}<span className="sr-only"> coins</span></span>}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {opening && <ChestDialog onClose={() => setOpening(false)} />}
      {buying && <BuyDialog item={buying} coins={bear.coins} onClose={() => setBuying(null)} onBought={() => { dressBear({ wear: { ...bear.wear, [buying.slot]: buying.id } }); setBuying(null); }} />}
    </div>
  );
}

function BuyDialog({ item, coins, onClose, onBought }: { item: Item; coins: number; onClose: () => void; onBought: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { price, label } = RARITIES[item.rarity];
  const short = price - coins;
  const buy = async () => {
    setBusy(true);
    setError("");
    try {
      await buyForBear(item.id);
      sounds.coin();
      onBought();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <StudyDialog label={`Buy ${item.name}`} onClose={onClose}>
      <div className="card-cute buy-dialog">
        <div className={`buy-picture ${item.rarity}`}><BearItem id={item.id} /></div>
        <span className={`rarity ${item.rarity}`}>{label}</span>
        <h2 className="font-display mt-2 text-2xl font-extrabold text-ink">{item.name}</h2>
        <p className="mt-1.5 text-sm text-ink-soft">
          {short > 0 ? `You need ${short} more ${short === 1 ? "coin" : "coins"}. Your daily chest is the way to get them.` : `You have ${coins} coins. You'd have ${coins - price} left.`}
        </p>
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-rose-700">{error}</p>}
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          {short <= 0 && (
            <button type="button" disabled={busy} onClick={buy} className="btn-pink inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold disabled:opacity-60">
              {busy ? "One moment…" : <>Buy for <Coin size={18} /> {price}</>}
            </button>
          )}
          <button type="button" onClick={onClose} className="btn-soft rounded-full px-5 py-2.5 text-sm font-bold">{short > 0 ? "OK" : "Not now"}</button>
        </div>
      </div>
    </StudyDialog>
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
