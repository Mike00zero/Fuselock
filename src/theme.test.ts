/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { CLASSIC_THEME, TILE_THEMES, colorTilesLeft, themeFor } from './theme.ts';

test('Pro themes fall back to Classic without Pro', () => {
  assert.equal(themeFor('neon', false).id, 'classic');
  assert.equal(themeFor('neon', true).id, 'neon');
  assert.equal(themeFor('nope', true).id, 'classic');
  assert.equal(themeFor(undefined, true), CLASSIC_THEME);
});

test('every theme has four distinct tile colors and its own color names', () => {
  const ids = new Set<string>();
  for (const t of TILE_THEMES) {
    assert.ok(!ids.has(t.id), `duplicate theme id ${t.id}`);
    ids.add(t.id);
    assert.equal(new Set(Object.values(t.tiles)).size, 4, `${t.name} tile colors`);
    assert.equal(new Set(Object.values(t.names)).size, 4, `${t.name} color names`);
  }
  assert.equal(colorTilesLeft('U', 2, themeFor('neon', true)), '2 more pink tiles');
  assert.equal(colorTilesLeft('R', 1), '1 more yellow tile');
});
