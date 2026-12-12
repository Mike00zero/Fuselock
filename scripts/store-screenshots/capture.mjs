// Captures raw Fuselock screens from the web build for App Store screenshots, by replaying each
// level's own winning plan (see plan.ts), so merges, stars and the Daily result are real.
// Usage: start the web build (npx expo start --web --port 8097), then from this folder:
//   npm i --no-save playwright@1.52.0 && npx playwright install chromium
//   node capture.mjs && node compose.mjs
// Raw captures go to ./raw (git-ignored); framed screenshots go to store/screenshots.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { dailyLevel, levelFor, stepsFor } from './plan.ts';

const URL = process.env.URL || 'http://localhost:8097';
const OUT = new globalThis.URL('./raw/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.ONLY || '12345';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// iPhone 6.9" in points, with its safe areas (status bar + Dynamic Island, home indicator).
const PHONE = { viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, insets: { top: 62, bottom: 34 } };

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = new Date();
const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);

/** Saved progress for a regular player: well into the game, a Daily streak going, sound off. */
function progressSeed() {
  const stars = {};
  for (let n = 1; n < 140; n++) stars[n] = n % 7 === 0 ? 2 : 3;
  return {
    unlocked: 140,
    stars,
    bestScores: {},
    streak: 6,
    lastDailyDate: dayKey(yesterday),
    daily: null,
    pastDailies: {},
    isPro: false,
    tileTheme: 'classic',
    soundOn: false,
    freeHints: 3,
    freeHintsDate: null,
  };
}

async function open(browser, path) {
  const { insets, ...opts } = PHONE;
  const ctx = await browser.newContext({ ...opts, colorScheme: 'dark' });
  const page = await ctx.newPage();
  // Headless Chromium reports env(safe-area-inset-*) as 0; answer the safe-area library's
  // measurement with the real phone's insets (same trick as Typo Tyrant's capture script).
  await page.addInitScript(({ top, bottom, seed }) => {
    localStorage.setItem('unjam.progress.v1', JSON.stringify(seed));
    const real = window.getComputedStyle.bind(window);
    window.getComputedStyle = (el, pseudo) => {
      const cs = real(el, pseudo);
      if (!el?.style?.cssText?.includes('safe-area-inset')) return cs;
      return new Proxy(cs, {
        get(t, k) {
          if (k === 'paddingTop') return `${top}px`;
          if (k === 'paddingBottom') return `${bottom}px`;
          if (k === 'paddingLeft' || k === 'paddingRight') return '0px';
          const v = t[k];
          return typeof v === 'function' ? v.bind(t) : v;
        },
      });
    };
  }, { ...insets, seed: progressSeed() });
  await page.goto(URL + path);
  // Fuselock's screens take the safe area straight from CSS env(), which headless Chromium reports
  // as 0, so pad the whole app instead: below the status bar and above the home indicator.
  await page.addStyleTag({
    content: `html, body { background: #12172E; }
      #root { box-sizing: border-box; height: 100vh; padding-top: ${insets.top}px; padding-bottom: ${insets.bottom}px; }`,
  });
  return { ctx, page };
}

async function waitBoard(page) {
  await page.waitForSelector('[aria-label*="pointing"]', { timeout: 90000 });
  await sleep(1200);
}

/** Taps the tile in a board cell (rows and columns are 0-based here, 1-based in labels). */
async function tap(page, { row, col }) {
  await page.locator(`[aria-label$="row ${row + 1}, column ${col + 1}"]`).first().click();
  await sleep(600);
}

async function shot(page, name) {
  await sleep(300);
  await page.screenshot({ path: `${OUT}${name}.png` });
  console.log('saved', name);
}

const browser = await chromium.launch();

// 1. A level in progress: a few moves in, with a merged block on the board.
if (ONLY.includes('1')) {
  const n = 40;
  const steps = stepsFor(levelFor(n));
  const { ctx, page } = await open(browser, `/level/${n}`);
  await waitBoard(page);
  // Stop once a few tiles have cleared (points on the board) and a merged block is showing.
  let exits = 0;
  const stop = steps.findIndex((s) => (exits += s.kind === 'exit' ? 1 : 0) >= 5 && s.blocks >= 2);
  for (const s of steps.slice(0, stop + 1)) await tap(page, s);
  await shot(page, '1-board');
  await ctx.close();
}

// 2. Merging: stop right after a block of 3 or more forms.
if (ONLY.includes('2')) {
  const n = 25;
  const steps = stepsFor(levelFor(n));
  const { ctx, page } = await open(browser, `/level/${n}`);
  await waitBoard(page);
  const stop = steps.findIndex((s) => s.blocks >= 3);
  for (const s of steps.slice(0, stop + 1)) await tap(page, s);
  await sleep(500);
  await shot(page, '2-merge');
  await ctx.close();
}

// 3. Three stars: play a whole level by its plan (no mistakes, par moves, target score).
if (ONLY.includes('3')) {
  const n = 40;
  const { ctx, page } = await open(browser, `/level/${n}`);
  await waitBoard(page);
  for (const s of stepsFor(levelFor(n))) await tap(page, s);
  await page.waitForSelector('text=Board clear!', { timeout: 15000 });
  await sleep(1500);
  await shot(page, '3-stars');
  await ctx.close();
}

// 4. The special tiles: a late level with chains, fuses, locks, ice and spinners.
if (ONLY.includes('4')) {
  const n = 130;
  const steps = stepsFor(levelFor(n));
  const { ctx, page } = await open(browser, `/level/${n}`);
  await waitBoard(page);
  for (const s of steps.slice(0, 2)) await tap(page, s);
  await shot(page, '4-tiles');
  await ctx.close();
}

// 5. Daily Fuse result, after solving today's board (this keeps the seeded streak going).
if (ONLY.includes('5')) {
  const level = dailyLevel(dayKey(today));
  const { ctx, page } = await open(browser, '/daily');
  await waitBoard(page);
  for (const s of stepsFor(level)) await tap(page, s);
  await page.waitForSelector('text=Defused!', { timeout: 15000 });
  await sleep(1500);
  await shot(page, '5-daily');
  await ctx.close();
}

await browser.close();
