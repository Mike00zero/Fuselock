// Synthesizes Fuselock's sound effects into assets/sounds/*.wav. No samples, no licenses.
// Run with: node scripts/make-sounds.mjs   (then tweak the recipes below and run again)

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 44100;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sounds');

// ---------- building blocks ----------

/** Seeded noise so every run produces identical files. */
function noiseGen(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
}

const buffer = (seconds) => new Float32Array(Math.round(seconds * RATE));

/** Adds a tone whose pitch glides from f0 to f1, with an exponential decay. */
function tone(buf, { start = 0, dur, f0, f1 = f0, gain = 0.5, decay = 8, harmonics = [1], attack = 0.004 }) {
  const s0 = Math.round(start * RATE);
  const n = Math.round(dur * RATE);
  let phase = 0;
  for (let i = 0; i < n && s0 + i < buf.length; i++) {
    const t = i / RATE;
    const f = f0 * Math.pow(f1 / f0, i / n);
    phase += (2 * Math.PI * f) / RATE;
    let v = 0;
    harmonics.forEach((h, k) => (v += h * Math.sin(phase * (k + 1))));
    const env = Math.min(1, t / attack) * Math.exp(-decay * t);
    buf[s0 + i] += v * env * gain;
  }
}

/** Adds noise through a sweeping one-pole low-pass filter: whooshes and thuds. */
function whoosh(buf, { start = 0, dur, cut0, cut1 = cut0, gain = 0.4, seed = 1, shape = 'swell' }) {
  const rand = noiseGen(seed);
  const s0 = Math.round(start * RATE);
  const n = Math.round(dur * RATE);
  let lp = 0;
  let lp2 = 0;
  for (let i = 0; i < n && s0 + i < buf.length; i++) {
    const p = i / n;
    const cut = cut0 * Math.pow(cut1 / cut0, p);
    const k = 1 - Math.exp((-2 * Math.PI * cut) / RATE);
    lp += k * (rand() - lp);
    lp2 += k * (lp - lp2);
    const env = shape === 'swell' ? Math.sin(Math.PI * Math.pow(p, 0.6)) : Math.exp(-p * 6);
    buf[s0 + i] += lp2 * env * gain * 3;
  }
}

/** Short fade at both ends (no clicks), then scale so the loudest sample hits `peak`. */
function finish(buf, peak = 0.7) {
  const fade = Math.round(0.003 * RATE);
  for (let i = 0; i < fade; i++) {
    buf[i] *= i / fade;
    buf[buf.length - 1 - i] *= i / fade;
  }
  let max = 0;
  for (const v of buf) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let i = 0; i < buf.length; i++) buf[i] *= peak / max;
  return buf;
}

function wav(buf) {
  const data = Buffer.alloc(buf.length * 2);
  buf.forEach((v, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

const note = (semitonesFromA4) => 440 * Math.pow(2, semitonesFromA4 / 12);
const BELL = [1, 0.35, 0.12, 0.05];
const PLUCK = [1, 0.5, 0.2];

// ---------- the sounds ----------

const sounds = {};

/** A tile sliding off the board: a soft tick, then an airy whoosh. */
sounds.slide = () => {
  const b = buffer(0.24);
  tone(b, { dur: 0.04, f0: 1400, f1: 900, gain: 0.25, decay: 60 });
  whoosh(b, { start: 0.01, dur: 0.22, cut0: 2500, cut1: 600, gain: 0.5, seed: 3 });
  return finish(b, 0.55);
};

/** Blocked tap (a mistake): a dull, low bump. */
sounds.blocked = () => {
  const b = buffer(0.2);
  tone(b, { dur: 0.2, f0: 150, f1: 85, gain: 0.8, decay: 18, harmonics: [1, 0.3] });
  whoosh(b, { dur: 0.08, cut0: 500, gain: 0.3, seed: 5, shape: 'decay' });
  return finish(b, 0.65);
};

/** Merging: a chunky "clunk" plus a bright pluck that climbs with the block's size. */
const MERGE_NOTES = [3, 7, 10, 15]; // C5, E5, G5, C6
MERGE_NOTES.forEach((semi, i) => {
  sounds[`merge${i + 2}`] = () => {
    const b = buffer(0.32);
    tone(b, { dur: 0.06, f0: 260, f1: 140, gain: 0.5, decay: 40 });
    tone(b, { start: 0.035, dur: 0.28, f0: note(semi), gain: 0.45, decay: 11, harmonics: PLUCK });
    tone(b, { start: 0.035, dur: 0.2, f0: note(semi + 12), gain: 0.12, decay: 16 });
    return finish(b, 0.65);
  };
});

/** A merged block leaving: a bigger whoosh with a quick sparkle on top. */
sounds.blockClear = () => {
  const b = buffer(0.5);
  whoosh(b, { dur: 0.3, cut0: 3500, cut1: 500, gain: 0.55, seed: 7 });
  [15, 19, 22, 27].forEach((semi, i) =>
    tone(b, { start: 0.05 + i * 0.045, dur: 0.3, f0: note(semi), gain: 0.22, decay: 10, harmonics: BELL }),
  );
  return finish(b, 0.65);
};

/** Each chain wave: a bubbly pop, a step higher every wave. */
const CHAIN_NOTES = [5, 7, 10, 12, 15, 17]; // pentatonic climb
CHAIN_NOTES.forEach((semi, i) => {
  sounds[`chain${i + 1}`] = () => {
    const b = buffer(0.18);
    tone(b, { dur: 0.16, f0: note(semi) * 0.7, f1: note(semi), gain: 0.5, decay: 20, harmonics: [1, 0.25] });
    whoosh(b, { dur: 0.1, cut0: 3000, cut1: 1200, gain: 0.15, seed: 11 + i });
    return finish(b, 0.55);
  };
});

/** A lock opening: two quick metallic clicks. */
sounds.unlock = () => {
  const b = buffer(0.22);
  tone(b, { dur: 0.05, f0: 2600, gain: 0.35, decay: 70, harmonics: [1, 0.6, 0.3] });
  tone(b, { start: 0.07, dur: 0.12, f0: 3300, gain: 0.35, decay: 40, harmonics: [1, 0.6, 0.3] });
  whoosh(b, { start: 0.07, dur: 0.04, cut0: 6000, gain: 0.15, seed: 13, shape: 'decay' });
  return finish(b, 0.5);
};

/** Cracking ice: a sharp crunch of bright noise with glassy tinkles. */
sounds.crack = () => {
  const b = buffer(0.32);
  whoosh(b, { dur: 0.07, cut0: 9000, cut1: 3000, gain: 0.5, seed: 17, shape: 'decay' });
  whoosh(b, { start: 0.03, dur: 0.05, cut0: 7000, cut1: 2500, gain: 0.35, seed: 19, shape: 'decay' });
  [31, 36, 34].forEach((semi, i) =>
    tone(b, { start: 0.02 + i * 0.05, dur: 0.22, f0: note(semi), gain: 0.16, decay: 22, harmonics: BELL }),
  );
  return finish(b, 0.55);
};

/** Spinners turning: a soft, quick ratchet. */
sounds.spin = () => {
  const b = buffer(0.14);
  [0, 0.035, 0.07].forEach((start, i) =>
    tone(b, { start, dur: 0.03, f0: 2200 + i * 250, gain: 0.22, decay: 90, harmonics: [1, 0.4] }),
  );
  whoosh(b, { dur: 0.12, cut0: 1800, cut1: 3200, gain: 0.12, seed: 23 });
  return finish(b, 0.3);
};

/** Fuse about to burn: a tense little tick. */
sounds.tick = () => {
  const b = buffer(0.09);
  tone(b, { dur: 0.08, f0: 1900, f1: 1700, gain: 0.4, decay: 45, harmonics: [1, 0.2] });
  return finish(b, 0.45);
};

/** Undo and other buttons: a soft click. */
sounds.click = () => {
  const b = buffer(0.06);
  tone(b, { dur: 0.05, f0: 900, f1: 600, gain: 0.4, decay: 70 });
  return finish(b, 0.4);
};

/** Board clear: a rising bell arpeggio that rings out. */
sounds.win = () => {
  const b = buffer(1.2);
  [3, 7, 10, 15].forEach((semi, i) =>
    tone(b, { start: i * 0.1, dur: 1.0, f0: note(semi), gain: 0.35, decay: 3.5, harmonics: BELL }),
  );
  tone(b, { start: 0.4, dur: 0.8, f0: note(22), gain: 0.15, decay: 4, harmonics: BELL });
  return finish(b, 0.7);
};

/** Losing (mistakes, fuse, out of moves, stuck): a gentle falling phrase. */
sounds.fail = () => {
  const b = buffer(0.9);
  [7, 3, -2].forEach((semi, i) =>
    tone(b, { start: i * 0.16, dur: 0.6, f0: note(semi - 12), gain: 0.4, decay: 4.5, harmonics: [1, 0.4, 0.15] }),
  );
  return finish(b, 0.6);
};

mkdirSync(OUT, { recursive: true });
for (const [name, make] of Object.entries(sounds)) {
  writeFileSync(join(OUT, `${name}.wav`), wav(make()));
}
console.log(`Wrote ${Object.keys(sounds).length} sounds to ${OUT}`);
