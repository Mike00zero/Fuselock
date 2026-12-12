// Cuts the clips from record.mjs into the App Store app preview: 886 x 1920, 30 fps, H.264 with
// an AAC stereo track of the game's own sound effects placed under each tap.
// Usage (after node record.mjs): node preview.mjs  → store/video/fuselock-app-preview.mp4
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const HERE = new URL('./', import.meta.url).pathname;
const REPO = new URL('../../', import.meta.url).pathname;
const clips = Object.fromEntries(JSON.parse(readFileSync(`${HERE}raw/video/clips.json`, 'utf8')).map((c) => [c.name, c]));
const SOUNDS = `${REPO}assets/sounds/`;
const OUT = `${REPO}store/video/fuselock-app-preview.mp4`;
mkdirSync(`${REPO}store/video`, { recursive: true });

/** A tap's sound plays as the tap lands; the frame showing it arrives about one frame later. */
const LAG = 0.03;
/** Chain waves follow their tap a merge-length plus a wave apart, as in use-game.ts. */
const WAVE = 0.15;

const winAt = (c) => c.events.find((e) => e.sounds[0] === 'win').t;
// [clip, from, to] in each clip's own time: the opening of A and B, the end of C and D.
const SEGMENTS = [
  ['a-merge', clips['a-merge'].start - 0.2, clips['a-merge'].start + 7.0],
  ['b-tiles', clips['b-tiles'].mark - 0.2, clips['b-tiles'].mark + 5.8],
  ['c-win', winAt(clips['c-win']) - 5.5, clips['c-win'].end],
  ['d-daily', winAt(clips['d-daily']) - 3.0, clips['d-daily'].end],
];

const inputs = [];
const video = [];
const hits = []; // [sound, seconds into the finished video]
let offset = 0;
for (const [name, from, to] of SEGMENTS) {
  // The screencast only sends a frame when the page changes, so hold each frame until the next one.
  const frames = clips[name].frames;
  const first = frames.findLastIndex((f) => f.t <= from);
  const list = [];
  for (let k = Math.max(0, first); k < frames.length && frames[k].t < to; k++) {
    const startAt = Math.max(frames[k].t, from);
    const until = Math.min(frames[k + 1]?.t ?? to, to);
    if (until > startAt) list.push(`file '${frames[k].file}'`, `duration ${(until - startAt).toFixed(4)}`);
  }
  list.push(list.at(-2)); // the concat demuxer needs the last file repeated
  const listFile = `${HERE}raw/video/${name}.txt`;
  writeFileSync(listFile, list.join('\n') + '\n');
  const i = inputs.push(['-f', 'concat', '-safe', '0', '-i', listFile]) - 1;
  video.push(`[${i}:v]fps=30,trim=duration=${(to - from).toFixed(3)},setpts=PTS-STARTPTS,scale=886:1920,setsar=1,format=yuv420p[v${i}]`);
  for (const e of clips[name].events) {
    if (e.t < from || e.t > to) continue;
    e.sounds.forEach((s, k) => hits.push([s, offset + (e.t - from) + LAG + (k ? 0.17 + WAVE * k : 0)]));
  }
  offset += to - from;
}
const length = offset;

// One input per sound effect, delayed to its moment and mixed down.
const audio = [];
hits.forEach(([sound, at], k) => {
  const i = inputs.push(['-i', `${SOUNDS}${sound}.wav`]) - 1;
  audio.push(`[${i}:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay=${Math.round(at * 1000)}:all=1[s${k}]`);
});
const mix = `${hits.map((_, k) => `[s${k}]`).join('')}amix=inputs=${hits.length}:normalize=0:dropout_transition=0,volume=0.8,apad,atrim=0:${length.toFixed(3)},afade=t=out:st=${(length - 0.6).toFixed(3)}:d=0.6[a]`;
const concat = `${SEGMENTS.map((_, i) => `[v${i}]`).join('')}concat=n=${SEGMENTS.length}:v=1:a=0,fade=t=in:st=0:d=0.3,fade=t=out:st=${(length - 0.6).toFixed(3)}:d=0.6[v]`;

execFileSync('ffmpeg', [
  '-v', 'error', '-y',
  ...inputs.flat(),
  '-filter_complex', [...video, concat, ...audio, mix].join(';'),
  '-map', '[v]', '-map', '[a]',
  '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.0', '-crf', '18', '-preset', 'slow', '-r', '30', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '256k', '-ar', '44100', '-ac', '2',
  '-movflags', '+faststart',
  OUT,
], { stdio: 'inherit' });
console.log(`wrote store/video/fuselock-app-preview.mp4 (${length.toFixed(1)}s, ${hits.length} sounds)`);
