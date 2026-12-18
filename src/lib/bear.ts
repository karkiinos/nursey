// The student's bear: what exists, what it wears, and how the daily crate picks a prize.
// Shared by the browser and the server (/api/bear). Models: scripts/build-bear.py -> public/bear/<id>.glb.

export type Slot = "hat" | "face" | "neck" | "top" | "sticker" | "hold" | "back";
export type Rarity = "starter" | "common" | "rare" | "super";

/** Keep this order: public/bear/items.webp is a 6-wide grid in the same order. */
export const ITEMS = [
  { id: "cap", name: "Nurse cap", slot: "hat", rarity: "starter" },
  { id: "stethoscope", name: "Stethoscope", slot: "neck", rarity: "starter" },
  { id: "beanie", name: "Cozy beanie", slot: "hat", rarity: "common" },
  { id: "bow", name: "Red bow", slot: "hat", rarity: "common" },
  { id: "bucket", name: "Garden hat", slot: "hat", rarity: "common" },
  { id: "chef", name: "Baker's hat", slot: "hat", rarity: "common" },
  { id: "strawberry", name: "Strawberry hat", slot: "hat", rarity: "rare" },
  { id: "flowers", name: "Flower crown", slot: "hat", rarity: "rare" },
  { id: "party", name: "Party hat", slot: "hat", rarity: "rare" },
  { id: "gradcap", name: "Graduation cap", slot: "hat", rarity: "rare" },
  { id: "frog", name: "Froggy hat", slot: "hat", rarity: "super" },
  { id: "crown", name: "Royal crown", slot: "hat", rarity: "super" },
  { id: "halo", name: "Halo", slot: "hat", rarity: "super" },
  { id: "bunny", name: "Bunny ears", slot: "hat", rarity: "common" },
  { id: "headphones", name: "Heart headphones", slot: "hat", rarity: "rare" },
  { id: "glasses", name: "Study glasses", slot: "face", rarity: "common" },
  { id: "facemask", name: "Clinical mask", slot: "face", rarity: "common" },
  { id: "hearts", name: "Heart glasses", slot: "face", rarity: "rare" },
  { id: "stars", name: "Star glasses", slot: "face", rarity: "rare" },
  { id: "scarf", name: "Winter scarf", slot: "neck", rarity: "common" },
  { id: "bandana", name: "Little scarf", slot: "neck", rarity: "common" },
  { id: "bowtie", name: "Dotty bow tie", slot: "neck", rarity: "common" },
  { id: "locket", name: "Heart locket", slot: "neck", rarity: "rare" },
  { id: "kandi", name: "Rave beads", slot: "neck", rarity: "rare" },
  { id: "denim", name: "Denim jacket", slot: "top", rarity: "common" },
  { id: "varsity", name: "Varsity jacket", slot: "top", rarity: "rare" },
  { id: "puffer", name: "Cloud puffer", slot: "top", rarity: "super" },
  { id: "smiley", name: "Smiley stickers", slot: "sticker", rarity: "common" },
  { id: "goldstar", name: "Gold star stickers", slot: "sticker", rarity: "common" },
  { id: "hot", name: "HOT stickers", slot: "sticker", rarity: "rare" },
  { id: "coffee", name: "Night-shift coffee", slot: "hold", rarity: "common" },
  { id: "daisy", name: "Big daisy", slot: "hold", rarity: "rare" },
  { id: "boba", name: "Boba tea", slot: "hold", rarity: "rare" },
  { id: "glowstick", name: "Glow stick", slot: "hold", rarity: "rare" },
  { id: "plushie", name: "Heart plushie", slot: "hold", rarity: "rare" },
  { id: "buns", name: "Fresh buns", slot: "hold", rarity: "rare" },
  { id: "balloon", name: "Heart balloon", slot: "hold", rarity: "super" },
  { id: "backpack", name: "School backpack", slot: "back", rarity: "common" },
  { id: "wings", name: "Angel wings", slot: "back", rarity: "super" },
  { id: "cape", name: "Super nurse cape", slot: "back", rarity: "super" },
] as const satisfies readonly { id: string; name: string; slot: Slot; rarity: Rarity }[];

export type Item = { id: string; name: string; slot: Slot; rarity: Rarity };
export const itemById = (id: string): Item | undefined => ITEMS.find((i) => i.id === id);

export const SLOTS: { id: Slot; label: string }[] = [
  { id: "hat", label: "Hats" },
  { id: "face", label: "Face" },
  { id: "neck", label: "Neck" },
  { id: "top", label: "Jackets" },
  { id: "sticker", label: "Stickers" },
  { id: "hold", label: "Paws" },
  { id: "back", label: "Back" },
];

export const RARITIES = {
  starter: { label: "Starter", chance: 0 },
  common: { label: "Common", chance: 60 },
  rare: { label: "Rare", chance: 30 },
  super: { label: "Super rare", chance: 10 },
} as const;

type Colour = { id: string; label: string; main: string; second: string };
/** main = fur, second = muzzle. */
export const FURS: Colour[] = [
  { id: "honey", label: "Honey", main: "#c4692f", second: "#f6c48f" },
  { id: "cocoa", label: "Cocoa", main: "#8a5a3e", second: "#e0b48c" },
  { id: "midnight", label: "Midnight", main: "#5c4a4a", second: "#c9aa94" },
  { id: "sand", label: "Sand", main: "#e8c08a", second: "#fff0d6" },
  { id: "polar", label: "Polar", main: "#f7f1ea", second: "#ffe2d6" },
  { id: "cloud", label: "Cloud", main: "#b9c2d3", second: "#eff3fb" },
  { id: "rose", label: "Rose", main: "#f3a5b5", second: "#ffe3e6" },
  { id: "lilac", label: "Lilac", main: "#bfa3e6", second: "#efe4ff" },
];
/** main = shirt, second = only for the little colour button. */
export const SHIRTS: Colour[] = [
  { id: "blue", label: "Scrub blue", main: "#a9c8fa", second: "#86aef2" },
  { id: "pink", label: "Pink", main: "#ffb3d1", second: "#f48ab5" },
  { id: "lavender", label: "Lavender", main: "#cbb8fa", second: "#a68df0" },
  { id: "mint", label: "Mint", main: "#a5e6c8", second: "#6ccaa2" },
  { id: "green", label: "Leaf", main: "#7ed67a", second: "#55b558" },
  { id: "butter", label: "Butter", main: "#ffe08a", second: "#f7c453" },
  { id: "peach", label: "Peach", main: "#ffbf9e", second: "#f79b74" },
  { id: "red", label: "Cherry", main: "#f4777f", second: "#d9515e" },
  { id: "navy", label: "Navy", main: "#5b73b5", second: "#42568f" },
  { id: "white", label: "White", main: "#fbfaf7", second: "#dfe6f2" },
];

export type BearLook = {
  wear: Partial<Record<Slot, string>>;
  fur: string;
  /** null = follow the app's colour theme. */
  shirt: string | null;
};
export type BearState = BearLook & {
  owned: string[];
  /** Day the last crate was opened, "YYYY-MM-DD" where the student lives. */
  lastCrate: string;
};

export const DEFAULT_BEAR: BearState = {
  wear: { hat: "cap", neck: "stethoscope" },
  fur: "honey",
  shirt: null,
  owned: ["cap", "stethoscope"],
  lastCrate: "",
};

/** Only real items the student has, in the right place. Never trusts what the browser sent. */
export function cleanLook(look: unknown, owned: string[]): BearLook {
  const l = (look && typeof look === "object" ? look : {}) as Partial<BearLook>;
  const wear: BearLook["wear"] = {};
  for (const { id: slot } of SLOTS) {
    const id = l.wear?.[slot];
    if (typeof id === "string" && owned.includes(id) && itemById(id)?.slot === slot) wear[slot] = id;
  }
  return {
    wear,
    fur: FURS.some((f) => f.id === l.fur) ? l.fur! : DEFAULT_BEAR.fur,
    shirt: SHIRTS.some((s) => s.id === l.shirt) ? l.shirt! : null,
  };
}

/** Fills in anything missing from a saved bear. */
export function readBear(saved: unknown): BearState {
  if (!saved || typeof saved !== "object") return DEFAULT_BEAR;
  const s = saved as Partial<BearState>;
  const had = Array.isArray(s.owned) ? s.owned : [];
  const owned = ITEMS.filter((i) => i.rarity === "starter" || had.includes(i.id)).map((i) => i.id as string);
  return { ...cleanLook(s, owned), owned, lastCrate: typeof s.lastCrate === "string" ? s.lastCrate : "" };
}

/** The owner's testing code: every item, without writing them to the account, so turning the code off undoes it. */
export const unlockAll = (bear: BearState): BearState => ({ ...bear, owned: ITEMS.map((i) => i.id) });

export const itemsLeft = (owned: string[]) => ITEMS.length - owned.length;

/** Today where the student lives. Unknown time zones count as UTC. */
export function dayIn(timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/** One crate a day, always something new. Returns null when today's is used or everything is collected. */
export function openCrate(bear: BearState, day: string, random = Math.random): { prize: string; bear: BearState } | null {
  if (bear.lastCrate >= day) return null;
  const left = (ITEMS as readonly Item[]).filter((i) => !bear.owned.includes(i.id));
  if (!left.length) return null;
  const groups = (["common", "rare", "super"] as const)
    .map((r) => ({ items: left.filter((i) => i.rarity === r), chance: RARITIES[r].chance }))
    .filter((g) => g.items.length);
  let roll = random() * groups.reduce((sum, g) => sum + g.chance, 0);
  const group = groups.find((g) => (roll -= g.chance) < 0) ?? groups[groups.length - 1];
  const prize = group.items[Math.floor(random() * group.items.length)].id;
  return { prize, bear: { ...bear, owned: [...bear.owned, prize], lastCrate: day } };
}
