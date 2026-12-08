# Fuselock

An arrow escape puzzle for iOS and Android, built with Expo (SDK 58) and Expo Router.

Tap an arrow and it slides off the board, but only if its path is clear. Clear the board in the right order.

## Run it

```bash
npm install
npx expo start        # then press i (iOS), a (Android) or w (web)
npm test              # puzzle engine tests
npm run typecheck
npx expo lint
```

Ads and purchases need a development or store build (`eas build --profile development`); in Expo Go and the browser, rewards are free and Pro unlocks for free in development. Fill in the AdMob and RevenueCat IDs listed at the top of `src/monetization.ts` before release.

## How it's organized

| Path | What it is |
|---|---|
| `src/game/engine.ts` | Pure puzzle logic: board rules, the backwards level generator, hints, daily seed, stars. No React. |
| `src/game/engine.test.ts` | Checks 300 generated levels are solvable, levels are deterministic, the daily seed is stable. |
| `src/game/use-game.ts` | One play-through: taps, undo, restart, hints, haptics. |
| `src/game/chapters.ts` | 30 levels per chapter and their names. |
| `src/store/progress.tsx` | Saved progress (AsyncStorage): unlocked level, stars, Daily streak, Pro, free hints. |
| `src/monetization.ts` | The only place ads (AdMob) and the Pro purchase (RevenueCat) happen. `monetization.web.ts` is the browser stand-in. |
| `src/components/board.tsx` | The grid, slide-off animations, blocked shake, hint glow. |
| `src/screens/*` | Home (level path), Game, Daily result (with share), Pro paywall. |
| `src/app/*` | Expo Router routes: `/`, `/level/[n]`, `/daily`, `/daily-result`, `/pro`. |
| `src/theme.ts` | Colors, fonts, radii from the design canvas. |

## Levels

Levels are generated, not hand-made. `generateLevel` builds a board backwards: it adds tiles one at a time, only where the new tile's exit is clear at that moment, so removing them in reverse always works. Every level is solvable, and the same seed gives the same board on every device.

- Level N uses `levelSeed(N)` and `difficultyFor(N)`. Tune the curve in `difficultyFor` once you have playtest data.
- The Daily Fuse uses `dailySeed(today)` with `DAILY_DIFFICULTY`, so everyone gets the same board.
- **Chain tiles** (double arrows, from level 16 and in the Daily Fuse) launch by themselves the moment their path clears, which can set off more chain tiles. `resolveChains` works out the waves; a whole chain reaction counts as one move, and Undo puts it all back. Chain tiles always start blocked, and removing tiles never traps another tile, so levels stay solvable. Tune how many appear with `chain` in `difficultyFor`.
- **Locked tiles** (padlock plus count, from level 31 and in the Daily Fuse) open once that many other tiles of their own color have been cleared, by tapping or by chains: a blue lock needs blue tiles, a yellow lock yellow ones. Locks go on different colors where possible and each opens on its own. Undo puts tiles back, so a lock can close again. Safety rule in `addLocks`: a lock never asks for more tiles than there are tappable tiles of its color at the start, so the level can never get stuck behind locks. Tune with `locks` and `maxLock` in `difficultyFor`.

- **Iced tiles** (frosted, from level 71) need two taps: the first cracks the ice and uses a move (never a mistake, even if the tile is blocked), the second slides it off. Nothing can merge into ice, and an iced tile can't merge until it's cracked. `minTapsLeft` counts each crack. Ice never goes on chain, locked or fuse tiles. Tune with `ice` in `difficultyFor`.
- **Spinner tiles** (lavender with a turn badge, from level 126) turn a quarter turn clockwise after every move (clears and cracks; merges are free and don't turn them). They have their own color, so they never merge and don't count toward locks. Spinners can jam (say the last two point at each other), so after each move `hasMove` checks a tap still exists; if not, the "Jammed!" popup offers to take back the last move. The generator plays every level through (`playRoute`), and if spinners would jam that route it turns them back into normal tiles one at a time, so every level can still be won. Tune with `spinners` in `difficultyFor`.
- The Daily Fuse has no ice or spinners, so it never shows a challenge before its level intro. Levels 1–70 generate exactly as before.

## Merging and score

- **Merging:** tap a blocked tile, and if the first tile in its path has the same color and direction (empty cells between them are fine), it slides up and merges into that tile instead of counting as a mistake. The block shows ×N and leaves as one once its path is clear. You can't merge into chain tiles or tiles that are still locked. A block keeps its members' earliest fuse deadline. Rules are in `mergeTarget` and `mergeInto`.
- **Moves:** merges are free. Only clearing a tile (or block) uses a move, so a block of N tiles costs 1 move instead of N. This is what makes the move limit bite: the order you clear tiles in matters, because clearing a tile too early can throw away a merge that needed it.
- **Locks:** tiles inside a block count toward a lock only when the block leaves the board.
- **Safety:** merging can never get a level stuck. The tapped tile was waiting on the tile ahead anyway, so merging is the same as removing it right after that tile, except its cell frees up sooner. A random-play test with merges mixed in checks 300 levels plus 120 Daily Fuses.
- **Score:** a tile is worth 10 points, and a block of N tiles is worth N × N × 10 (×2 = 40, ×3 = 90). Chain tiles score too. Undo takes the points back. The best score for each level is saved (`bestScores`), and the Daily Fuse result and share text include the score.
- **Stars:** each level has three goals, and each one met earns a star (clearing the board always earns at least 1): no mistakes, no more moves than par, and at least the target score. Par (`level.par`) and the target (`level.targetScore`) are the moves and points of the careful play-through (`playRoute`), which wins with no mistakes, so 3 stars is always possible. A test plays every level's `plan` to check it. The level-complete card lists the three goals and how the player did. Rules are in `starGoals` and `starsFor`.
- The level 4 intro tip explains merging (`MERGE_START_LEVEL`). Merges can happen on any level.

## Ways to lose

- **Mistakes:** the level is lost on the 4th blocked tap (`MAX_MISTAKES` in `engine.ts`).
- **Move limit:** the moves a careful play-through needs, plus a small spare (`moveAllowance` in `difficultyFor`: 3 for levels 1–3, 2 for levels 4–10, then 1). The careful play-through (`playRoute`) merges whenever it can and avoids clears that waste a merge, so careless play runs out. A test checks that more than 80% of levels from 11 on can't be finished without merging. Undo puts the board back but not the move it used.
- **Stuck:** after every move, `minTapsLeft` works out the fewest moves that could still clear the board. A tile can only merge if a tile of its color and direction is still ahead in its line, since tiles never move except to leave. If the moves used plus that minimum are more than the limit, the level is lost straight away with a "Stuck!" popup, instead of making the player play out a lost board. A test checks the minimum is never too high, so the popup never fires on a board that can still be won.
- **Fuse tiles** (dark ring, countdown chip and a little lit fuse like the app icon's, drawn by `src/components/fuse-cord.tsx`; from level 20 and in the Daily Fuse) must be cleared before the countdown reaches 0. The generator plays a winning route that goes for each fuse (`playRoute`) and sets the deadline to that move plus `fuseSlack`, so every fuse level can be won but wasted moves get punished. Hints follow that route.

After losing, the player can try again or continue once (`CONTINUE_BONUS` in `use-game.ts`): +1 mistake, +3 fuse moves or +5 moves. Continuing costs a rewarded ad, or is free with Pro. When out of moves or stuck, continuing adds 5 moves, or enough to make the board winnable again if that's more.

## Sound

Sound effects are synthesized by `scripts/make-sounds.mjs` (no samples, no licenses) into `assets/sounds/*.wav`. To change a sound, edit its recipe in that script and run `node scripts/make-sounds.mjs`.

- `src/sound.ts` preloads every sound at startup and plays them with `expo-audio`. It keeps three players per sound so fast taps overlap, each rewound as soon as it finishes. Sounds mix with the player's own music and respect the silent switch.
- Events: ice cracks (`crack`), spinners turn (`spin`), tile slides off (`slide`), merged block clears (`blockClear`), merge (`merge2`–`merge5`, higher for bigger blocks), chain waves (`chain1`–`chain6`, climbing), blocked tap (`blocked`), lock opens (`unlock`), fuse at 2 or fewer moves (`tick`), Undo (`click`), win and lose.
- The speaker button on the game screen turns sound off or on (saved as `soundOn`).
- The `expo-audio` config plugin is set with no microphone and no background audio, so the app asks for no extra permissions.

## App icon

`scripts/make-icon.mjs` draws the icon (four arrow tiles in a pinwheel: a fuse tile with a lit fuse, a chain tile, a locked tile and a plain one) and writes `icon.png`, the Android adaptive layers (background, foreground, monochrome for themed icons), `splash-icon.png` and `favicon.png` into `assets/images`. Edit the drawing in that script and run `node scripts/make-icon.mjs` (macOS only: it renders with `scripts/render-svg.swift`). iOS uses `icon.png`.

## Going live with ads and Pro

Both need a development build (`npx expo run:ios` or `eas build --profile development`), not Expo Go.

1. **Ads:** `npx expo install react-native-google-mobile-ads`, add your AdMob app IDs to `app.json`, then fill in `showRewardedAd` and `maybeShowInterstitial` in `src/monetization.ts`.
2. **Pro:** `npx expo install react-native-purchases`, create a one-time "pro" product in App Store Connect and Google Play, connect them in RevenueCat, then fill in `purchasePro` and `restorePurchases`.

The stub `purchasePro` always succeeds so you can test Pro in development. On the Pro screen, a "Dev only: remove Pro" link turns it back off.

## Not built yet

- Themes (planned post-launch update).
- Past Daily Fuses for Pro (the paywall lists it; there's no archive screen yet).
- A real "Top X% today" figure (needs a small backend).
- Analytics events (level start/finish/fail, hint use, ad views, Pro purchases).

## Pro extras

- **Past Daily Fuses** (`/daily-archive`, `/past-daily/[date]`): every day's board from `ARCHIVE_START` to yesterday, rebuilt from its date (`dailyLevel`). Results go in `pastDailies` and never touch the streak; replaying keeps the best score.
- **Themes** (`/themes`, `TILE_THEMES` in `theme.ts`): tile, board and cell colors, plus the color names used in lock tips ("2 more pink tiles"). Classic is free; the rest need Pro, and a Pro theme falls back to Classic if Pro goes away (`themeFor`). Clear View uses Okabe–Ito colors for colorblind players.
