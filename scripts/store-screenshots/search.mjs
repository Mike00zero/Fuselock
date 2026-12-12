// Makes the iOS 27 search result video: live gameplay (the board cropped from the app preview)
// on the background from art.mjs. 2880 x 1920 (3:2), 30 fps, H.264, no audio: Apple plays these
// muted, on a loop. Usage (after preview.mjs and art.mjs): node search.mjs
import { execFileSync } from 'node:child_process';

const HERE = new URL('./', import.meta.url).pathname;
const REPO = new URL('../../', import.meta.url).pathname;
const PREVIEW = `${REPO}store/video/fuselock-app-preview.mp4`;
const OUT = `${REPO}store/creative/search-result.mp4`;

// Where the board sits in the preview's 886 x 1920 frames (the same on every level), plus a margin.
const CROP = { x: 30, y: 452, size: 826 };
// The panel it goes in, as drawn by art.mjs.
const BOARD = { x: 1090, y: 610, size: 700 };
// The preview's first three parts: merges, level 130's special tiles, a three-star win.
const LENGTH = 22.0;

execFileSync('ffmpeg', [
  '-v', 'error', '-y',
  '-loop', '1', '-framerate', '30', '-i', `${HERE}raw/search-bg.png`,
  '-t', String(LENGTH), '-i', PREVIEW,
  '-filter_complex', [
    `[1:v]crop=${CROP.size}:${CROP.size}:${CROP.x}:${CROP.y},scale=${BOARD.size}:${BOARD.size}:flags=lanczos[b]`,
    `[0:v][b]overlay=${BOARD.x}:${BOARD.y}:shortest=1,format=yuv420p,` +
      `fade=t=in:st=0:d=0.4,fade=t=out:st=${(LENGTH - 0.5).toFixed(2)}:d=0.5[v]`,
  ].join(';'),
  '-map', '[v]', '-an', '-t', String(LENGTH),
  '-c:v', 'libx264', '-profile:v', 'high', '-crf', '18', '-preset', 'slow', '-r', '30', '-pix_fmt', 'yuv420p',
  '-movflags', '+faststart',
  OUT,
], { stdio: 'inherit' });
console.log('wrote store/creative/search-result.mp4');
