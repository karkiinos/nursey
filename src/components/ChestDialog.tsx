"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { gsap } from "gsap";
import { Volume2, VolumeX, X } from "lucide-react";
import BearItem from "@/components/BearItem";
import Coin from "@/components/Coin";
import StudyDialog from "@/components/StudyDialog";
import type { ChestScene } from "@/components/chestScene";
import { WEEK, isGolden, itemById, RARITIES, RARITY_ORDER, rollPrize, type Rarity, type Reward } from "@/lib/bear";
import { setSound, sounds, useSoundOn } from "@/lib/sound";
import { dressBear, rollChest, useBear } from "@/lib/useBear";

type Prize = { item?: string; coins?: number };
const WINNER = 38; // where the prize sits on the wheel
const CELL = 118; // one item and its gap, in step with .chest-strip in workspace.css
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const rarityOf = (p: Prize): Rarity | "coins" => (p.item ? itemById(p.item)!.rarity : "coins");

/** The daily chest: it drops in, she taps it, it opens, the prizes roll past and one is hers. */
export default function ChestDialog({ onClose }: { onClose: () => void }) {
  const { bear, streak: today } = useBear();
  const [streak] = useState(today); // stays put while the prize is saved
  const golden = isGolden(streak);
  const [stage, setStage] = useState<"wait" | "opening" | "roll" | "won">("wait");
  const [reward, setReward] = useState<Reward | null>(null);
  const [strip, setStrip] = useState<Prize[]>([]);
  const [error, setError] = useState("");
  const [picture, setPicture] = useState(false); // no WebGL: a still picture instead
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ChestScene | null>(null);
  const wheel = useRef<HTMLDivElement>(null);
  const pointer = useRef<HTMLElement>(null);
  const keep = useRef<(() => void) | null>(null);
  const box = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  const soundOn = useSoundOn();

  useEffect(() => box.current?.focus(), []); // Enter opens it straight away
  useEffect(() => {
    let gone = false;
    void import("@/components/chestScene")
      .then(async ({ createChestScene }) => {
        if (gone || !canvas.current) return;
        const made = createChestScene(canvas.current, golden);
        if (!made) return setPicture(true);
        scene.current = made;
        if (!calm()) setTimeout(() => !gone && sounds.thud(), 510);
        await made.drop();
      })
      .catch(() => !gone && setPicture(true));
    return () => {
      gone = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, [golden]);

  const open = async () => {
    if (busy.current) return;
    busy.current = true;
    setStage("opening");
    sounds.rattle();
    try {
      const [result] = await Promise.all([rollChest(), scene.current?.shake() ?? pause(500)]);
      keep.current = result.keep;
      sounds.open();
      void scene.current?.open();
      const prize: Prize = result.reward.item ? { item: result.reward.item } : result.reward.duplicate ? { item: result.reward.duplicate } : { coins: result.reward.coins };
      // The items rolling past follow the chest's real odds.
      const rolled: Prize[] = Array.from({ length: WINNER + 6 }, () => rollPrize(golden));
      rolled[WINNER] = prize;
      setReward(result.reward);
      setStrip(rolled);
      await pause(calm() ? 0 : 950);
      setStage(calm() ? "won" : "roll");
    } catch (e) {
      setError((e as Error).message);
    }
  };

  // The wheel: fast, then slower and slower, with a tick for every item that passes the pointer.
  useEffect(() => {
    if (stage !== "roll" || !wheel.current) return;
    const el = wheel.current;
    let passed = 0;
    let lastTick = 0;
    const land = -WINNER * CELL;
    const off = (Math.random() - 0.5) * CELL * 0.66; // stops a little off-centre, then settles
    const spin = gsap
      .timeline({ onComplete: () => setStage("won") })
      .fromTo(el, { x: CELL * 3 }, {
        x: land + off,
        duration: 5.6,
        ease: "power3.out",
        onUpdate() {
          const now = Math.round(-Number(gsap.getProperty(el, "x")) / CELL);
          if (now === passed) return;
          passed = now;
          const t = performance.now();
          if (t - lastTick < 34) return;
          lastTick = t;
          sounds.tick(0.86 + 0.34 * this.progress());
          gsap.fromTo(pointer.current, { rotation: -20 }, { rotation: 0, duration: 0.2, ease: "back.out(3)", overwrite: true });
        },
      })
      .to(el, { x: land, duration: 0.3, ease: "power2.inOut" }, "+=.12")
      .to({}, { duration: 0.4 });
    return () => void spin.kill();
  }, [stage]);

  const prizeItem = reward ? itemById(reward.item ?? reward.duplicate ?? "") : undefined;
  const level = prizeItem ? Math.max(0, RARITY_ORDER.indexOf(prizeItem.rarity) - 1) : 0;
  // The prize joins the closet once it has been revealed, or if she closes the window early.
  useEffect(() => {
    if (stage !== "won") return;
    keep.current?.();
    if (prizeItem) sounds.win(level);
    else sounds.coin();
  }, [stage, prizeItem, level]);
  const close = () => {
    keep.current?.();
    onClose();
  };
  const won = stage === "won" && reward;
  const look = prizeItem ? prizeItem.rarity : "coins";

  return (
    <StudyDialog label="Daily chest" onClose={close}>
      <div className={`chest-dialog ${stage} ${won ? look : ""}`}>
        <div className="chest-top">
          <button type="button" aria-label="Sounds" aria-pressed={soundOn} title={soundOn ? "Turn sounds off" : "Turn sounds on"} onClick={() => setSound(!soundOn)}>
            {soundOn ? <Volume2 size={19} /> : <VolumeX size={19} />}
          </button>
          <span className="chest-purse"><Coin size={20} /> {bear.coins}<span className="sr-only"> coins</span></span>
          <button type="button" aria-label="Close" onClick={close}><X size={20} /></button>
        </div>

        {error ? (
          <div className="chest-error">
            <p role="alert">{error}</p>
            <button type="button" onClick={close} className="btn-soft rounded-full px-6 py-2.5 text-sm font-bold">Close</button>
          </div>
        ) : (
          <>
            <div className="chest-head">
              {!won && <h2>{stage === "roll" ? "What will it be?" : stage === "opening" ? "Here it comes…" : golden ? "Your golden chest is here" : "Your daily chest is here"}</h2>}
              {stage === "wait" && <Week streak={streak} />}
            </div>

            <button ref={box} type="button" className="chest-box" onClick={open} disabled={stage !== "wait"} aria-label="Open the chest">
              {picture ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={golden ? "/bear/chest-golden.webp" : "/bear/chest-closed.webp"} alt="" width={480} height={480} />
              ) : (
                <canvas ref={canvas} aria-hidden />
              )}
            </button>

            {stage === "wait" && <p className="chest-tap">Tap the chest to open it</p>}
            {(stage === "opening" || stage === "roll") && (
              <div className={`chest-wheel ${stage === "roll" ? "on" : ""}`} aria-hidden>
                <i ref={pointer} className="chest-pointer" />
                <div ref={wheel} className="chest-strip">
                  {strip.map((p, i) => (
                    <span key={i} className={rarityOf(p)}>
                      {p.item ? <BearItem id={p.item} /> : <><Coin size={50} /><b>{p.coins}</b></>}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {won && (
              <div className="chest-won">
                <div className={`chest-prize ${look}`}>
                  <span className="rays" aria-hidden />
                  <span className="halo" aria-hidden />
                  {level > 0 && (
                    <span className="stars" aria-hidden>
                      {Array.from({ length: 5 + level * 4 }, (_, i) => (
                        <i key={i} style={{ "--turn": `${i * 137.5}deg`, "--far": `${92 + (i % 4) * 17}px`, animationDelay: `${(i % 7) * 0.27}s` } as CSSProperties} />
                      ))}
                    </span>
                  )}
                  <span className="float">{prizeItem ? <BearItem id={prizeItem.id} /> : <Coin size={128} />}</span>
                </div>
                <div role="status">
                  {prizeItem && <span className={`rarity ${prizeItem.rarity}`}>{RARITIES[prizeItem.rarity].label}</span>}
                  <h2>{prizeItem ? prizeItem.name : `${reward.coins} coins`}</h2>
                  <p>
                    {reward.item
                      ? "Added to your closet."
                      : reward.duplicate
                        ? <>You already have this one, so here are <strong>{reward.coins} coins</strong> instead.</>
                        : `You have ${bear.coins} now. Spend them in your bear's closet.`}
                  </p>
                </div>
                <div className="chest-buttons">
                  {reward.item && prizeItem ? (
                    <>
                      <button
                        type="button"
                        autoFocus
                        className="btn-pink rounded-full px-7 py-3 text-sm font-bold"
                        onClick={() => {
                          keep.current?.();
                          dressBear({ wear: { ...bear.wear, [prizeItem.slot]: prizeItem.id } });
                          onClose();
                        }}
                      >
                        Wear it now
                      </button>
                      <button type="button" className="quiet" onClick={close}>Save for later</button>
                    </>
                  ) : (
                    <button type="button" autoFocus className="btn-pink rounded-full px-8 py-3 text-sm font-bold" onClick={close}>Collect</button>
                  )}
                </div>
                <small>{isGolden(streak + 1) ? "Come back tomorrow for a golden chest" : `Day ${streak} in a row. Your next chest is ready tomorrow`}</small>
              </div>
            )}
          </>
        )}
      </div>
    </StudyDialog>
  );
}

/** Seven days, with the golden chest at the end. */
export function Week({ streak }: { streak: number }) {
  const day = ((Math.max(streak, 1) - 1) % WEEK) + 1;
  return (
    <ol className="chest-week" aria-label={`Day ${day} of ${WEEK}. Day ${WEEK} is a golden chest.`}>
      {Array.from({ length: WEEK }, (_, i) => (
        <li key={i} className={i + 1 < day ? "done" : i + 1 === day ? "now" : ""}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={i + 1 === WEEK ? "/bear/chest-golden.webp" : "/bear/chest-closed.webp"} alt="" width={480} height={480} />
          <span>{i + 1 === day ? "Today" : `Day ${i + 1}`}</span>
        </li>
      ))}
    </ol>
  );
}
