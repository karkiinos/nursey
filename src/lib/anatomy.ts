// The Visual Study lessons, and how typed answers are checked.
import { PARTS, type Layer, type Part } from "./anatomyParts";

export interface StudySet {
  id: string;
  title: string;
  about: string;
  layer: Layer;
  parts: string[];
  /** Everything drawn around the parts. Leave out for the whole skeleton. */
  around?: string[];
  /** Limbs: hide the left side, so the right one can be seen from every angle. */
  oneSide?: boolean;
  /** Smallest half-height of the picture in metres, and how much to centre on the whole area (0 to 1). */
  zoom: number;
  pull?: number;
  /** Muscles that lie under the others, one list per deeper layer. "Find it" peels off the layers above the one it asks for. */
  under?: string[][];
}

const SKULL = ["frontal", "parietal", "temporal", "occipital", "sphenoid", "ethmoid", "zygomatic", "maxilla", "mandible", "nasal", "vomer", "lacrimal", "palatine", "concha", "teeth"];
const NECK = ["hyoid", "atlas", "axis", "cervical"];
const HAND = ["scaphoid", "lunate", "triquetrum", "pisiform", "trapezium", "trapezoid", "capitate", "hamate", "metacarpals", "finger-phalanges"];
const FOOT = ["talus", "calcaneus", "navicular", "cuboid", "cuneiform-medial", "cuneiform-intermediate", "cuneiform-lateral", "metatarsals", "toe-phalanges"];
const TRUNK = ["manubrium", "sternum", "xiphoid", "true-ribs", "false-ribs", "floating-ribs", "thoracic", "lumbar", "sacrum", "hip-bone"];
const ARM = ["clavicle", "scapula", "humerus", "radius", "ulna"];
const LEG = ["hip-bone", "sacrum", "femur", "patella", "tibia", "fibula"];

export const SETS: StudySet[] = [
  { id: "skull", title: "Skull: the outside", about: "The big bones you can see and feel", layer: "bones", zoom: 0.13, pull: 0.9, around: SKULL,
    parts: ["frontal", "parietal", "temporal", "occipital", "zygomatic", "maxilla", "mandible", "nasal"] },
  { id: "skull-hidden", title: "Skull: the hidden six", about: "The ones everyone forgets", layer: "bones", zoom: 0.1, pull: 0.35, around: SKULL,
    parts: ["sphenoid", "ethmoid", "vomer", "lacrimal", "palatine", "concha"] },
  { id: "spine", title: "Neck and spine", about: "From C1 down to the sacrum", layer: "bones", zoom: 0.15, around: [...SKULL, ...NECK, ...TRUNK],
    parts: ["hyoid", "atlas", "axis", "cervical", "thoracic", "lumbar", "sacrum"] },
  { id: "chest", title: "Rib cage", about: "Breastbone and ribs", layer: "bones", zoom: 0.2, pull: 0.2, around: [...NECK, ...TRUNK, "costal-cartilage", "clavicle", "scapula"],
    parts: ["manubrium", "sternum", "xiphoid", "true-ribs", "false-ribs", "floating-ribs"] },
  { id: "arm", title: "Shoulder and arm", about: "Collarbone to wrist", layer: "bones", zoom: 0.2, pull: 0.25, around: [...ARM, ...HAND, ...TRUNK], oneSide: true,
    parts: ["clavicle", "scapula", "humerus", "radius", "ulna"] },
  { id: "hand", title: "Wrist and hand", about: "All eight carpals, plus the rest", layer: "bones", zoom: 0.052, pull: 0.1, around: [...HAND, "radius", "ulna"], oneSide: true,
    parts: HAND },
  { id: "leg", title: "Hip and leg", about: "Pelvis to shin", layer: "bones", zoom: 0.22, pull: 0.2, around: [...LEG, ...FOOT], oneSide: true,
    parts: ["hip-bone", "femur", "patella", "tibia", "fibula"] },
  { id: "foot", title: "Ankle and foot", about: "Seven tarsals, plus the toes", layer: "bones", zoom: 0.1, pull: 0.2, around: [...FOOT, "tibia", "fibula"], oneSide: true,
    parts: FOOT },

  { id: "neck-muscles", title: "Jaw and neck", about: "Chewing, turning, breathing hard", layer: "muscles", zoom: 0.16, around: [...SKULL, ...NECK, "clavicle", "scapula", "manubrium", "true-ribs", "thoracic"],
    parts: ["temporalis", "masseter", "sternocleidomastoid", "platysma", "scalenes", "sternohyoid", "digastric", "splenius-capitis"],
    under: [["sternocleidomastoid", "digastric", "sternohyoid", "splenius-capitis"], ["scalenes"]] },
  { id: "chest-muscles", title: "Chest and abdomen", about: "Pecs, abs and breathing muscles", layer: "muscles", zoom: 0.27, pull: 0.3, around: [...NECK, ...TRUNK, "clavicle", "scapula", "humerus", "costal-cartilage"],
    parts: ["pectoralis-major", "pectoralis-minor", "serratus-anterior", "external-intercostals", "diaphragm", "rectus-abdominis", "external-oblique"],
    under: [["pectoralis-minor", "serratus-anterior"], ["external-intercostals"], ["diaphragm"]] },
  { id: "back-muscles", title: "Back", about: "Traps, lats and spine support", layer: "muscles", zoom: 0.3, pull: 0.3, around: [...SKULL, ...NECK, ...TRUNK, "clavicle", "scapula", "humerus"],
    parts: ["trapezius", "latissimus-dorsi", "rhomboids", "levator-scapulae", "erector-spinae"],
    under: [["rhomboids", "levator-scapulae"], ["erector-spinae"]] },
  { id: "shoulder-muscles", title: "Shoulder and upper arm", about: "Rotator cuff, biceps, triceps", layer: "muscles", zoom: 0.18, around: [...ARM, ...TRUNK], oneSide: true,
    parts: ["deltoid", "supraspinatus", "infraspinatus", "teres-minor", "subscapularis", "teres-major", "biceps-brachii", "brachialis", "triceps-brachii"],
    under: [["supraspinatus", "infraspinatus", "teres-minor", "subscapularis", "brachialis"]] },
  { id: "forearm-muscles", title: "Forearm", about: "Wrist and finger movers", layer: "muscles", zoom: 0.17, around: ["humerus", "radius", "ulna", ...HAND], oneSide: true,
    parts: ["brachioradialis", "pronator-teres", "flexor-carpi-radialis", "palmaris-longus", "flexor-carpi-ulnaris", "extensor-digitorum", "supinator"],
    under: [["pronator-teres"], ["supinator"]] },
  { id: "hip-muscles", title: "Hip and pelvis", about: "Glutes and injection sites", layer: "muscles", zoom: 0.2, around: ["lumbar", ...LEG], oneSide: true,
    parts: ["gluteus-maximus", "gluteus-medius", "gluteus-minimus", "piriformis", "tensor-fasciae-latae", "psoas-major", "iliacus", "levator-ani"],
    under: [["gluteus-medius", "tensor-fasciae-latae", "psoas-major", "iliacus", "levator-ani"], ["gluteus-minimus", "piriformis"]] },
  { id: "thigh-muscles", title: "Thigh", about: "Quads, hamstrings, inner thigh", layer: "muscles", zoom: 0.27, around: LEG, oneSide: true,
    parts: ["rectus-femoris", "vastus-lateralis", "vastus-medialis", "vastus-intermedius", "sartorius", "gracilis", "adductors", "biceps-femoris", "semitendinosus", "semimembranosus"],
    under: [["vastus-intermedius", "adductors", "semimembranosus"]] },
  { id: "calf-muscles", title: "Lower leg", about: "Calf, shin and ankle", layer: "muscles", zoom: 0.24, around: ["femur", "patella", "tibia", "fibula", ...FOOT], oneSide: true,
    parts: ["gastrocnemius", "soleus", "tibialis-anterior", "tibialis-posterior", "fibularis-longus", "extensor-digitorum-longus"],
    under: [["soleus"], ["tibialis-posterior"]] },

  { id: "knee", title: "Knee joint", about: "ACL, PCL, MCL, LCL and meniscus", layer: "tissue", zoom: 0.075, around: ["femur", "tibia", "fibula", "patella"], oneSide: true,
    parts: ["acl", "pcl", "mcl", "lcl", "meniscus", "patellar-ligament"] },
  { id: "joints", title: "Cartilage, bands, tendons", about: "What holds the skeleton together", layer: "tissue", zoom: 0.13, oneSide: true,
    parts: ["costal-cartilage", "intervertebral-discs", "pubic-symphysis", "interosseous-forearm", "flexor-retinaculum", "iliotibial-band", "achilles-tendon", "long-plantar-ligament"] },
  { id: "airway", title: "Throat and airway", about: "The cartilage that protects breathing", layer: "tissue", zoom: 0.05, pull: 0.3, around: ["hyoid"],
    parts: ["epiglottis", "thyroid-cartilage", "cricoid-cartilage", "cricothyroid-ligament", "arytenoid-cartilage", "thyrohyoid-membrane"] },
];

export const LAYERS: { id: Layer; label: string }[] = [
  { id: "bones", label: "Bones" },
  { id: "muscles", label: "Muscles" },
  { id: "tissue", label: "Connective tissue" },
];

/** Surprise tests: each round takes `MIX_SIZE` random parts from the lessons. */
export const MIX_SIZE = 10;
const taught = (layer?: Layer) => [...new Set(SETS.filter((s) => !layer || s.layer === layer).flatMap((s) => s.parts))];
export const MIXES: StudySet[] = [
  { id: "mix-all", title: "Mix of everything", about: "Any bone, muscle or ligament", layer: "bones", zoom: 0.2, parts: taught() },
  { id: "mix-bones", title: "Bones mix", about: "From skull to toes", layer: "bones", zoom: 0.2, parts: taught("bones") },
  { id: "mix-muscles", title: "Muscles mix", about: "The big movers and the deep ones", layer: "muscles", zoom: 0.2, parts: taught("muscles") },
  { id: "mix-tissue", title: "Connective tissue mix", about: "Ligaments, tendons and cartilage", layer: "tissue", zoom: 0.2, parts: taught("tissue") },
];
/** The taster on the public home page. No account, no time limit, no saved score. */
export const DEMO: StudySet = { id: "mix-demo", title: "Try it", about: "Five to start", layer: "bones", zoom: 0.2, parts: ["mandible", "femur", "patella", "clavicle", "scapula"] };
export const isMix = (set: StudySet) => set.id.startsWith("mix-");
/** The lesson that teaches a part: it knows how to show it. */
export const lessonOf = (id: string) => SETS.find((s) => s.parts.includes(id))!;

export const around = (set: StudySet) => set.around ?? PARTS.filter((p) => p.layer === "bones").map((p) => p.id);

/** Parts that cover `id`, so it couldn't be tapped. */
export function covering(set: StudySet, id: string) {
  const depth = (part: string) => 1 + (set.under ?? []).findIndex((layer) => layer.includes(part));
  return set.parts.filter((p) => depth(p) < depth(id));
}

/** Ignores capitals, punctuation, plurals and filler words such as "bone", so "Nasal bones" = "nasal". */
export function plain(text: string) {
  const words = text.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ");
  const kept = words.filter((w) => !/^(the|of|bones?|muscles?)$/.test(w));
  return (kept.length ? kept : words).map((w) => (w.length > 4 ? w.replace(/s$/, "") : w)).join(" ");
}

const answers = (part: Part) => [part.name, ...part.also].map(plain);

export const isAnswer = (part: Part, text: string) => answers(part).includes(plain(text));

function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** A small spelling slip, and not the name of something else (trapezium is not trapezoid). */
export function isClose(part: Part, text: string) {
  const typed = plain(text);
  if (typed.length < 4 || PARTS.some((p) => p.id !== part.id && isAnswer(p, text))) return false;
  return answers(part).some((a) => a.length > 4 && distance(a, typed) <= (a.length > 8 ? 2 : 1));
}
