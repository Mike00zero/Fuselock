// Draws Fuselock's app icon, Android adaptive layers, splash image and favicon into assets/images.
// Run on macOS with: node scripts/make-icon.mjs   (rendering uses scripts/render-svg.swift)
//
// The design: four arrow tiles in a pinwheel, each nudged outward along its arrow as if it's
// sliding off the board. Three of them show the game's challenges: a fuse tile (countdown chip
// and a lit fuse), a chain tile (double chevron, dashed ring) and a locked tile (padlock). The
// fourth is a plain tile.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'images');
const RENDER = join(ROOT, 'scripts', 'render-svg.swift');

const C = {
  ground: '#12172E',
  groundLight: '#232B55',
  ink: '#141A33',
  text: '#F4F1EA',
  coral: ['#FF7A5C', '#D4553A'],
  sun: ['#FFC845', '#D99E1F'],
  mint: ['#3FD8A6', '#24AE82'],
  sky: ['#69B4FF', '#3F8BDB'],
};

const TILE = 290;
const GAP = 42;
const PUSH = 32; // how far each tile is nudged along its arrow
const R = 70; // corner radius
const LIP = 22; // depth of the darker edge under each tile

const near = 512 - GAP / 2 - TILE;
const far = 512 + GAP / 2;
const TILES = {
  fuse: { x: near, y: near - PUSH, rot: 0, color: C.coral },
  chain: { x: far + PUSH, y: near, rot: 90, color: C.sun },
  lock: { x: far, y: far + PUSH, rot: 180, color: C.mint },
  plain: { x: near - PUSH, y: far, rot: 270, color: C.sky },
};
const center = (t) => ({ cx: t.x + TILE / 2, cy: t.y + TILE / 2 });

const defs = `<defs>
  <radialGradient id="bg" cx="50%" cy="40%" r="75%">
    <stop offset="0" stop-color="${C.groundLight}"/><stop offset="1" stop-color="${C.ground}"/>
  </radialGradient>
  <radialGradient id="glow">
    <stop offset="0" stop-color="#FFF4C8"/>
    <stop offset="0.35" stop-color="${C.sun[0]}" stop-opacity="0.75"/>
    <stop offset="0.7" stop-color="${C.coral[0]}" stop-opacity="0.18"/>
    <stop offset="1" stop-color="${C.coral[0]}" stop-opacity="0"/>
  </radialGradient>
</defs>`;

/** A 24-unit icon (pointing up) scaled to `size`, rotated and centered on (cx, cy). */
function glyph(paths, { cx, cy }, size, rot, stroke) {
  return `<g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${size / 24}) translate(-12 -12)"
    fill="none" stroke="${stroke}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
    ${paths.map((d) => `<path d="${d}"/>`).join('')}</g>`;
}
const ARROW = ['M12 19V5', 'M6 11l6-6 6 6'];
const CHEVRONS = ['M6 12l6-6 6 6', 'M6 19l6-6 6 6'];

/** Four-point star centered on (cx, cy). */
function star(cx, cy, r, fill) {
  const k = r * 0.2;
  return `<path fill="${fill}" d="M${cx} ${cy - r}Q${cx + k} ${cy - k} ${cx + r} ${cy}
    Q${cx + k} ${cy + k} ${cx} ${cy + r}Q${cx - k} ${cy + k} ${cx - r} ${cy}Q${cx - k} ${cy - k} ${cx} ${cy - r}Z"/>`;
}

function tileBody({ x, y, color }, mono) {
  if (mono) return `<rect x="${x}" y="${y}" width="${TILE}" height="${TILE + LIP}" rx="${R}" fill="#fff"/>`;
  return `<rect x="${x}" y="${y + LIP + 10}" width="${TILE}" height="${TILE}" rx="${R}" fill="#0A0D1C" opacity="0.4"/>
    <rect x="${x}" y="${y + LIP}" width="${TILE}" height="${TILE}" rx="${R}" fill="${color[1]}"/>
    <rect x="${x}" y="${y}" width="${TILE}" height="${TILE}" rx="${R}" fill="${color[0]}"/>`;
}

const number = (cx, cy, size, n, fill) =>
  `<text x="${cx}" y="${cy + size * 0.36}" fill="${fill}" font-family="Avenir Next, Helvetica"
    font-weight="800" font-size="${size}" text-anchor="middle">${n}</text>`;

/** Fuse tile: the countdown chip on its top-right corner (as in the game), with a lit fuse rising above it. */
function fuseTile(mono) {
  const t = TILES.fuse;
  const chip = { cx: t.x + TILE - 30, cy: t.y + 30, r: 62 };
  const cord = `M${chip.cx + 4} ${chip.cy - 58} C${chip.cx + 28} ${chip.cy - 96} ${chip.cx - 10} ${chip.cy - 124} ${chip.cx + 16} ${chip.cy - 158}`;
  const spark = { cx: chip.cx + 20, cy: chip.cy - 168, s: 0.72 };
  const body = tileBody(t, mono) + glyph(ARROW, center(t), TILE * 0.5, t.rot, mono ? '#000' : C.ink);
  if (mono) {
    return `<path d="${cord}" fill="none" stroke="#fff" stroke-width="28" stroke-linecap="round"/>${body}
      <circle cx="${chip.cx}" cy="${chip.cy}" r="${chip.r + 12}" fill="#000"/>
      <circle cx="${chip.cx}" cy="${chip.cy}" r="${chip.r}" fill="#000" stroke="#fff" stroke-width="9"/>
      ${number(chip.cx, chip.cy, chip.r * 1.25, 3, '#fff')}${star(spark.cx, spark.cy, 70 * spark.s, '#fff')}`;
  }
  const s = spark.s;
  return `<path d="${cord}" fill="none" stroke="#3A2C1E" stroke-width="36" stroke-linecap="round"/>
    <path d="${cord}" fill="none" stroke="#EADBB6" stroke-width="24" stroke-linecap="round"/>
    <path d="${cord}" fill="none" stroke="#B4955F" stroke-width="24" stroke-dasharray="8 17"/>
    ${body}
    <circle cx="${chip.cx}" cy="${chip.cy + 7}" r="${chip.r}" fill="#0A0D1C" opacity="0.35"/>
    <circle cx="${chip.cx}" cy="${chip.cy}" r="${chip.r}" fill="${C.ink}" stroke="${C.text}" stroke-width="9"/>
    ${number(chip.cx, chip.cy, chip.r * 1.25, 3, C.text)}
    <circle cx="${spark.cx}" cy="${spark.cy}" r="${120 * s}" fill="url(#glow)"/>
    ${star(spark.cx, spark.cy, 80 * s, '#FFFDF5')}
    <circle cx="${spark.cx + 86 * s}" cy="${spark.cy - 58 * s}" r="${10 * s}" fill="${C.sun[0]}"/>
    <circle cx="${spark.cx - 78 * s}" cy="${spark.cy - 70 * s}" r="${8 * s}" fill="#FFE9A8"/>
    <circle cx="${spark.cx - 92 * s}" cy="${spark.cy + 30 * s}" r="${6 * s}" fill="${C.sun[0]}"/>`;
}

/** Chain tile: double chevron inside a dashed ring, like in the game. */
function chainTile(mono) {
  const t = TILES.chain;
  const inset = 26;
  const ring = `<rect x="${t.x + inset}" y="${t.y + inset}" width="${TILE - inset * 2}" height="${TILE - inset * 2}"
    rx="${R - 20}" fill="none" stroke="${mono ? '#000' : C.ink}" stroke-opacity="${mono ? 1 : 0.5}"
    stroke-width="10" stroke-dasharray="30 20"/>`;
  return tileBody(t, mono) + ring + glyph(CHEVRONS, center(t), TILE * 0.54, t.rot, mono ? '#000' : C.ink);
}

/** Locked tile: a padlock on its bottom-left corner, mirroring the fuse, showing how many tiles it still needs. */
function lockTile(mono) {
  const t = TILES.lock;
  const cx = t.x + 26;
  const cy = t.y + TILE - 10;
  const shackle = `M${cx - 30} ${cy - 30} V${cy - 56} A30 30 0 0 1 ${cx + 30} ${cy - 56} V${cy - 30}`;
  const body = { x: cx - 56, y: cy - 36, w: 112, h: 96 };
  const base = tileBody(t, mono) + glyph(ARROW, center(t), TILE * 0.5, t.rot, mono ? '#000' : C.ink);
  if (mono) {
    return `${base}
      <path d="${shackle}" fill="none" stroke="#000" stroke-width="40" stroke-linecap="round"/>
      <rect x="${body.x - 12}" y="${body.y - 12}" width="${body.w + 24}" height="${body.h + 24}" rx="34" fill="#000"/>
      <path d="${shackle}" fill="none" stroke="#fff" stroke-width="18" stroke-linecap="round"/>
      <rect x="${body.x}" y="${body.y}" width="${body.w}" height="${body.h}" rx="24" fill="#000" stroke="#fff" stroke-width="9"/>
      ${number(cx, cy + 12, 66, 2, '#fff')}`;
  }
  return `${base}
    <path d="${shackle}" fill="none" stroke="${C.ink}" stroke-width="32" stroke-linecap="round"/>
    <path d="${shackle}" fill="none" stroke="${C.text}" stroke-width="16" stroke-linecap="round"/>
    <rect x="${body.x}" y="${body.y + 7}" width="${body.w}" height="${body.h}" rx="24" fill="#0A0D1C" opacity="0.35"/>
    <rect x="${body.x}" y="${body.y}" width="${body.w}" height="${body.h}" rx="24" fill="${C.ink}" stroke="${C.text}" stroke-width="9"/>
    ${number(cx, cy + 12, 66, 2, C.text)}`;
}

function plainTile(mono) {
  const t = TILES.plain;
  return tileBody(t, mono) + glyph(ARROW, center(t), TILE * 0.5, t.rot, mono ? '#000' : C.ink);
}

/** The artwork. `mono` draws it in white with black cutouts, which the renderer turns see-through (Android themed icons). */
const artwork = ({ mono = false } = {}) =>
  plainTile(mono) + chainTile(mono) + lockTile(mono) + fuseTile(mono);

const background = `<rect width="1024" height="1024" fill="url(#bg)"/>`;
const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${defs}${body}</svg>`;

// The artwork's visual center (the fuse spark and the padlock reach past the tiles, top and bottom).
const MID = { x: 512, y: 474 };
/** Scales the artwork about its center. Android crops adaptive icons to a circle, so its layers are smaller. */
const scaled = (s, body) => `<g transform="translate(512 512) scale(${s}) translate(${-MID.x} ${-MID.y})">${body}</g>`;

const files = {
  'icon.png': [svg(background + scaled(0.9, artwork())), 1024],
  'android-icon-background.png': [svg(background), 1024],
  'android-icon-foreground.png': [svg(scaled(0.6, artwork())), 1024],
  'android-icon-monochrome.png': [svg(scaled(0.6, artwork({ mono: true }))), 1024, '--luminance-alpha'],
  'splash-icon.png': [svg(scaled(0.96, artwork())), 1024],
  'favicon.png': [svg(background + scaled(0.98, artwork())), 48],
};

const tmp = mkdtempSync(join(tmpdir(), 'fuselock-icon-'));
for (const [name, [content, size, ...flags]] of Object.entries(files)) {
  const src = join(tmp, name.replace('.png', '.svg'));
  writeFileSync(src, content);
  execFileSync('swift', [RENDER, src, join(OUT, name), String(size), ...flags], { stdio: 'inherit' });
  console.log(`wrote ${name} (${size}px)`);
}
