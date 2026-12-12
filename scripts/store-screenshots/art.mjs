// Renders the App Store's iOS 27 creative assets: the product page header image, and the
// background of the search result video (search.mjs puts live gameplay on it).
// Sizes and safe areas follow Apple's "Creative assets specifications".
// Usage: node art.mjs  → store/creative/header.png and raw/search-bg.png
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';

const REPO = new URL('../../', import.meta.url).pathname;
const RAW = new URL('./raw/', import.meta.url).pathname;
mkdirSync(`${REPO}store/creative`, { recursive: true });
mkdirSync(RAW, { recursive: true });
const b64 = (p) => readFileSync(p).toString('base64');
const font = (fam, w) => b64(`${REPO}node_modules/@expo-google-fonts/${fam.toLowerCase()}/${w}/${fam}_${w}.ttf`);
const FREDOKA = font('Fredoka', '700Bold');
const ICON = b64(`${REPO}assets/images/icon.png`);

// Fuselock's tile colors by direction, and the game's arrow and chain-arrow shapes.
const TILES = [['#FF7A5C', 0], ['#FFC845', 90], ['#3FD8A6', 180], ['#69B4FF', 270]];
const ARROW = '<path d="M12 19V5"/><path d="M6 11l6-6 6 6"/>';
const CHAIN = '<path d="M6 12l6-6 6 6"/><path d="M6 19l6-6 6 6"/>';

/** A field of game tiles across the canvas, in a fixed pseudo-random pattern. */
function tileField(w, h, size) {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const gap = Math.round(size * 0.14);
  const out = [];
  for (let y = -size / 2; y < h; y += size + gap) {
    for (let x = -size / 3; x < w; x += size + gap) {
      if (rand() < 0.22) continue; // some empty cells, like a board mid-game
      const [color, rot] = TILES[Math.floor(rand() * 4)];
      const chain = rand() < 0.12;
      out.push(`<div class="t" style="left:${x}px;top:${y}px;width:${size}px;height:${size}px;background:${color}">
        <svg viewBox="0 0 24 24" style="transform:rotate(${rot}deg)">${chain ? CHAIN : ARROW}</svg></div>`);
    }
  }
  return out.join('');
}

const CSS = `
  @font-face { font-family: F; font-weight: 700; src: url(data:font/ttf;base64,${FREDOKA}); }
  html, body { margin: 0; overflow: hidden; background: #12172E; }
  .field { position: absolute; inset: 0; filter: blur(3px) saturate(0.9); opacity: 0.55; }
  .t { position: absolute; border-radius: 22%; box-shadow: inset 0 -10px 0 rgba(0,0,0,0.18); display: grid; place-items: center; }
  .t svg { width: 52%; height: 52%; fill: none; stroke: #141A33; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
  .shade { position: absolute; inset: 0; }
  .icon { border-radius: 22.37%; box-shadow: 0 30px 80px rgba(0,0,0,0.55), 0 0 120px rgba(255,200,69,0.25); }
  .name { font-family: F, sans-serif; font-weight: 700; color: #F4F1EA; line-height: 1; letter-spacing: -0.01em; }
  .tag { font-family: F, sans-serif; font-weight: 700; line-height: 1.05;
    background: linear-gradient(180deg, #FFE7A0, #FFC845); -webkit-background-clip: text; background-clip: text; color: transparent; }
`;

const browser = await chromium.launch();
const page = await browser.newPage();

// Product page header: 3840 x 1646 (21:9), PNG without alpha. Key art inside the safe area,
// 1646 x 661 at (1097, 493); the tile field is the atmospheric art across the full canvas.
{
  const [w, h] = [3840, 1646];
  const safe = { x: 1097, y: 493, w: 1646, h: 661 };
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<!doctype html><html><head><style>${CSS}
    .shade { background: radial-gradient(ellipse 1500px 700px at ${safe.x + safe.w / 2}px ${safe.y + safe.h / 2}px, rgba(18,23,46,0.97) 35%, rgba(18,23,46,0.55) 70%, rgba(18,23,46,0.15)); }
    .key { position: absolute; left: ${safe.x}px; top: ${safe.y}px; width: ${safe.w}px; height: ${safe.h}px;
      display: flex; align-items: center; justify-content: center; gap: 90px; }
  </style></head><body style="width:${w}px;height:${h}px">
    <div class="field">${tileField(w, h, 230)}</div><div class="shade"></div>
    <div class="key">
      <img class="icon" src="data:image/png;base64,${ICON}" style="width:520px;height:520px">
      <div><div class="name" style="font-size:250px">Fuselock</div>
        <div class="tag" style="font-size:118px;margin-top:34px">Slide. Merge.<br>Beat the fuse.</div></div>
    </div></body></html>`);
  await page.evaluate(() => document.fonts.ready);
  const key = await page.$eval('.key > div', (e) => e.getBoundingClientRect().width + 610);
  if (key > safe.w) throw new Error(`header key art is ${key}px wide, more than the ${safe.w}px safe area`);
  await page.screenshot({ path: `${REPO}store/creative/header.png`, omitBackground: false });
  console.log('wrote store/creative/header.png');
}

// Search result video background: 2880 x 1920 (3:2). At this size the safe area is
// 1626 x 772 at (627, 574) (Apple's 2168 x 1030 at (836, 765) for 3840 x 2560, scaled).
// The live board goes in the panel in the middle (BOARD below must match search.mjs).
{
  const [w, h] = [2880, 1920];
  const safe = { x: 627, y: 574, w: 1626, h: 772 };
  const BOARD = { x: 1090, y: 610, size: 700 };
  const pad = 22;
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<!doctype html><html><head><style>${CSS}
    .shade { background: radial-gradient(ellipse 1300px 650px at ${w / 2}px ${safe.y + safe.h / 2}px, rgba(18,23,46,0.97) 45%, rgba(18,23,46,0.6) 75%, rgba(18,23,46,0.2)); }
    .panel { position: absolute; left: ${BOARD.x - pad}px; top: ${BOARD.y - pad}px; width: ${BOARD.size + 2 * pad}px; height: ${BOARD.size + 2 * pad}px;
      background: #12172E; border-radius: 44px; box-shadow: 0 0 0 3px rgba(255,255,255,0.06), 0 40px 90px rgba(0,0,0,0.5), 0 0 140px rgba(255,200,69,0.18); }
    .side { position: absolute; top: ${safe.y}px; height: ${safe.h}px; display: flex; flex-direction: column; justify-content: center; }
  </style></head><body style="width:${w}px;height:${h}px">
    <div class="field">${tileField(w, h, 200)}</div><div class="shade"></div>
    <div class="panel"></div>
    <div class="side" style="left:${safe.x}px;width:${BOARD.x - pad - safe.x - 40}px;align-items:center;gap:40px">
      <img class="icon" src="data:image/png;base64,${ICON}" style="width:250px;height:250px">
      <div class="name" style="font-size:92px">Fuselock</div>
    </div>
    <div class="side" style="left:${BOARD.x + BOARD.size + pad + 40}px;width:${safe.x + safe.w - (BOARD.x + BOARD.size + pad + 40)}px;align-items:flex-start">
      <div class="tag" style="font-size:86px;white-space:nowrap">Slide.<br>Merge.<br>Beat the<br>fuse.</div>
    </div></body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${RAW}search-bg.png` });
  console.log('wrote raw/search-bg.png');
}

await browser.close();
