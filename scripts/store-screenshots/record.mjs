// Records short clips of real Fuselock play from the web build for the App Store app preview,
// by replaying each level's winning plan (see plan.ts). Frames come from Chrome's screencast, which
// stamps each one with the wall clock; taps and their sounds are logged on the same clock, so
// preview.mjs can line the game's sound effects up with the picture exactly.
// Usage: start the web build (npx expo start --web --port 8097), then from this folder:
//   node record.mjs && node preview.mjs
import { chromium } from 'playwright';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dailyLevel, levelFor, stepsFor } from './plan.ts';

const URL = process.env.URL || 'http://localhost:8097';
const OUT = new globalThis.URL('./raw/video/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 443 x 960 points at 2x is 886 x 1920, the App Store's portrait preview size for 6.9" iPhones.
const VIEW = { width: 443, height: 960 };
const SIZE = { width: 886, height: 1920 };
const INSETS = { top: 62, bottom: 34 };

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = new Date();
const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);

function progressSeed() {
  const stars = {};
  for (let n = 1; n < 140; n++) stars[n] = n % 7 === 0 ? 2 : 3;
  return {
    unlocked: 140, stars, bestScores: {}, streak: 6, lastDailyDate: dayKey(yesterday), daily: null,
    pastDailies: {}, isPro: false, tileTheme: 'classic', soundOn: false, freeHints: 3, freeHintsDate: null,
  };
}

/**
 * Records one clip. `play(tap)` drives the page; each tap is logged with its time since the
 * recording started. Returns where the board first appeared and where the clip should end.
 */
async function clip(browser, name, path, play) {
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 2, colorScheme: 'dark' });
  const page = await ctx.newPage();
  const t0 = Date.now();
  T0 = t0;
  const dir = `${OUT}${name}/`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const frames = [];
  const cdp = await ctx.newCDPSession(page);
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const file = `${dir}${String(frames.length).padStart(5, '0')}.jpg`;
    writeFileSync(file, Buffer.from(data, 'base64'));
    frames.push({ file, t: metadata.timestamp - t0 / 1000 });
    await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await page.addInitScript((seed) => localStorage.setItem('unjam.progress.v1', JSON.stringify(seed)), progressSeed());
  await page.goto(URL + path);
  // Same safe-area padding as the screenshots: below the status bar, above the home indicator.
  await page.addStyleTag({
    content: `html, body { background: #12172E; }
      #root { box-sizing: border-box; height: 100vh; padding-top: ${INSETS.top}px; padding-bottom: ${INSETS.bottom}px; }`,
  });
  await page.waitForSelector('[aria-label*="pointing"]', { timeout: 90000 });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: SIZE.width, maxHeight: SIZE.height });
  await sleep(800);
  const start = (Date.now() - t0) / 1000;
  const events = [];
  const tap = async ({ row, col, sounds }, pause) => {
    events.push({ t: (Date.now() - t0) / 1000, sounds });
    await page.locator(`[aria-label$="row ${row + 1}, column ${col + 1}"]`).first().click();
    await sleep(pause);
  };
  const extra = await play(page, tap, (sound) => events.push({ t: (Date.now() - t0) / 1000, sounds: [sound] }));
  const end = (Date.now() - t0) / 1000;
  await cdp.send('Page.stopScreencast');
  await sleep(200);
  await ctx.close();
  console.log('recorded', name, `${(end - start).toFixed(1)}s`, `${frames.length} frames`);
  return { name, start, end, events, frames, ...extra };
}

const browser = await chromium.launch();
const clips = [];
let T0 = 0; // the current clip's start, for clips that mark a moment of their own

// A. Merging: level 25 from the start, through its ×3 merge and a few clears.
clips.push(await clip(browser, 'a-merge', '/level/25', async (page, tap) => {
  for (const s of stepsFor(levelFor(25)).slice(0, 11)) await tap(s, 650);
}));

// B. Special tiles: level 130's ice, spinners, locks and fuses. Its first 12 taps are mostly free
// merges, so play them quickly and mark where the lively part starts (clears, an ice crack, a chain).
clips.push(await clip(browser, 'b-tiles', '/level/130', async (page, tap) => {
  const steps = stepsFor(levelFor(130));
  for (const s of steps.slice(0, 12)) await tap(s, 300);
  await sleep(400);
  const mark = (Date.now() - T0) / 1000;
  for (const s of steps.slice(12, 22)) await tap(s, 600);
  return { mark };
}));

// C. A win: level 23 played to the end (chain reactions included), then its three-star card.
clips.push(await clip(browser, 'c-win', '/level/23', async (page, tap, sound) => {
  for (const s of stepsFor(levelFor(23))) await tap(s, 420);
  await page.waitForSelector('text=Board clear!', { timeout: 15000 });
  sound('win');
  await sleep(3200);
}));

// D. Daily Fuse: today's board solved quickly, ending on the result card.
clips.push(await clip(browser, 'd-daily', '/daily', async (page, tap, sound) => {
  for (const s of stepsFor(dailyLevel(dayKey(today)))) await tap(s, 380);
  await page.waitForSelector('text=Defused!', { timeout: 15000 });
  sound('win');
  await sleep(3000);
}));

await browser.close();
writeFileSync(`${OUT}clips.json`, JSON.stringify(clips, null, 2));
console.log('wrote', `${OUT}clips.json`);
