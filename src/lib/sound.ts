"use client";
import { useSyncExternalStore } from "react";

// Little sounds, made in the browser (no audio files). One switch turns them all off, remembered on this device.
const KEY = "nursely_sound";
let on: boolean | null = null;
let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
const listeners = new Set<() => void>();

function soundOn() {
  if (on === null) {
    try {
      on = localStorage.getItem(KEY) !== "off";
    } catch {
      on = true;
    }
  }
  return on;
}

export function setSound(next: boolean) {
  on = next;
  try {
    localStorage.setItem(KEY, next ? "on" : "off");
  } catch {
    // Storage blocked: it lasts until the page closes.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useSoundOn = () => useSyncExternalStore(subscribe, soundOn, () => true);

/** Browsers only allow sound after a tap or a key, which is when all of these play. */
function audio() {
  if (!soundOn()) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(ac: AudioContext, freq: number, at: number, length: number, volume: number, type: OscillatorType = "sine", to = freq) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  const t = ac.currentTime + at;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

function puff(ac: AudioContext, freq: number, length: number, volume: number, at = 0) {
  if (!noise) {
    noise = ac.createBuffer(1, ac.sampleRate * 0.4, ac.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = ac.currentTime + at;
  const source = ac.createBufferSource();
  const filter = ac.createBiquadFilter();
  const gain = ac.createGain();
  source.buffer = noise;
  filter.type = "bandpass";
  filter.frequency.value = freq;
  filter.Q.value = 1.1;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  source.connect(filter).connect(gain).connect(ac.destination);
  source.start(t);
  source.stop(t + length);
}

const vary = () => 0.93 + Math.random() * 0.14;

export const sounds = {
  /** A soft keyboard click; a little different each time, like real keys. */
  key: () => {
    const ac = audio();
    if (!ac) return;
    puff(ac, 2500 * vary(), 0.028, 0.2);
    tone(ac, 230 * vary(), 0, 0.045, 0.07, "triangle", 130);
  },
  erase: () => {
    const ac = audio();
    if (!ac) return;
    puff(ac, 1300 * vary(), 0.032, 0.17);
    tone(ac, 165 * vary(), 0, 0.045, 0.06, "triangle", 100);
  },
  right: () => {
    const ac = audio();
    if (!ac) return;
    [659, 880, 1319].forEach((f, i) => tone(ac, f, i * 0.07, 0.24, 0.07));
  },
  wrong: () => {
    const ac = audio();
    if (ac) tone(ac, 210, 0, 0.18, 0.07, "triangle", 140);
  },
  /** One item passing the pointer on the chest's wheel. */
  tick: (pitch = 1) => {
    const ac = audio();
    if (!ac) return;
    puff(ac, 3200 * pitch, 0.018, 0.16);
    tone(ac, 880 * pitch, 0, 0.03, 0.05, "square", 520 * pitch);
  },
  thud: () => {
    const ac = audio();
    if (!ac) return;
    tone(ac, 130, 0, 0.24, 0.26, "sine", 46);
    puff(ac, 380, 0.13, 0.18);
  },
  rattle: () => {
    const ac = audio();
    if (ac) [0, 0.09, 0.18, 0.27, 0.36].forEach((t) => puff(ac, 850 * vary(), 0.05, 0.14, t));
  },
  open: () => {
    const ac = audio();
    if (!ac) return;
    puff(ac, 620, 0.2, 0.2);
    [392, 523, 659, 784, 1047].forEach((f, i) => tone(ac, f, 0.05 + i * 0.06, 0.32, 0.055));
  },
  coin: () => {
    const ac = audio();
    if (!ac) return;
    tone(ac, 988, 0, 0.09, 0.07, "square");
    tone(ac, 1319, 0.08, 0.34, 0.07, "square");
  },
  /** The prize reveal. `level` 0 to 3 = common to legendary: more notes, longer. */
  win: (level: number) => {
    const ac = audio();
    if (!ac) return;
    const notes = [523, 659, 784, 1047, 1319, 1568, 2093].slice(0, 3 + level * 1.4);
    notes.forEach((f, i) => tone(ac, f, i * 0.085, 0.5 + level * 0.15, 0.07));
    if (level > 1) [523, 659, 784].forEach((f) => tone(ac, f, notes.length * 0.085, 1.5, 0.045, "triangle"));
  },
};
