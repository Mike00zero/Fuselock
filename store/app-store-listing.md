# Fuselock: App Store listing (v1.0)

Copy-paste text for App Store Connect. Character limits are Apple's; counts are checked.

Reworked after a guideline 4.3(a) ("spam") rejection on December 29, 2026: the first listing led with the generic "tap an arrow and it slides off the board" pitch shared by many arrow-escape apps. This one leads with what is Fuselock's own (merging against a move limit, burning fuses, locks, ice, spinners, three star goals, the Daily Fuse).

---

## App Information

| Field | Value |
|---|---|
| Name (30) | Fuselock: Merge & Defuse |
| Subtitle (30) | Puzzles with burning fuses |
| Primary category | Games → Puzzle |
| Secondary category | Games → Board |
| Content rights | Does not contain third-party content |
| Privacy Policy URL | https://mike00zero.github.io/Fuselock/privacy-policy.html |

## Version 1.0 page

| Field | Value |
|---|---|
| Support URL | https://mike00zero.github.io/Fuselock/support.html |
| Marketing URL (optional) | https://mike00zero.github.io/Fuselock/ |
| Copyright | 2026 Mike Pisanchik |
| Version | 1.0.0 |
| Price | Free |
| In-App Purchase to attach | Fuselock Pro (`fuselock.pro`), $4.99 |

### Promotional Text (170, can change any time without review)

Merge matching tiles to beat the move limit, clear burning fuses before they reach zero, and earn three stars on every level. Plus a new Daily Fuse every day.

### Keywords (100, comma-separated, no spaces)

```
arrow,arrows,slide,tiles,brain,logic,unblock,daily,iq,mind,teaser,strategy,offline,block,game,chain
```

Words already in the name and subtitle (fuselock, merge, defuse, puzzles, burning, fuses) are left out because Apple indexes those anyway. "Arrow" moved from the name into the keywords so search still finds Fuselock.

### Description (4000)

Built by Mike Pisanchik, a solo developer.

Merge tiles. Beat the fuse. Earn three stars.

Fuselock is a puzzle game about planning ahead. Every level has a move limit, and clearing tiles one by one won't get you there. Merge matching tiles into blocks for free, clear a whole block in a single move, and keep an eye on the fuses: they burn down with every move you make.

MERGE TO BEAT THE MOVE LIMIT
Each tile points a direction and leaves the board that way when its path is clear. Tap a blocked tile whose neighbor ahead has the same color and direction, and the two merge into one block, for free. A block clears in just one move and scores big: a block of 3 is worth 9 times a single tile. Clear a tile too early and you throw away a merge you needed.

BEAT THE FUSE
Fuse tiles count down with every move. Clear them before they reach zero, by clearing the tiles in their way first, or the level is lost.

THREE GOALS, THREE STARS
Each level has three goals, shown while you play:
• No mistakes
• Finish within par moves
• Reach the target score
Every level can be solved, and three stars is always possible.

NEW TILES KEEP COMING
• Chain tiles launch by themselves the moment their path clears, and can set off a chain reaction.
• Locked tiles open once you've cleared enough tiles of their color.
• Iced tiles take two taps: the first one cracks the ice.
• Spinner tiles turn a quarter turn after every move.

DAILY FUSE
One new puzzle every day, the same board for everyone. Keep your streak going and share a colored grid of how you solved it, with no spoilers.

PLAY YOUR WAY
• Hundreds of levels across chapters like First Spark, Cold Snap and Spin Cycle
• Undo, restart and hints when you're stuck
• No account needed, and your progress stays on your device
• Clear View theme with colors chosen for colorblind players

FUSELOCK PRO
One-time purchase, no subscription:
• No ads, ever
• 3 free hints every day
• Free continues after a fail
• Every past Daily Fuse to catch up on
• All tile and board themes: Neon, Pastel, Ember and Clear View

Questions or ideas? Email mpisanchik@gmail.com. I read every message.

Privacy policy: https://mike00zero.github.io/Fuselock/privacy-policy.html

### What's New (for later versions)

Not shown for version 1.0.

---

## Screenshots

Needed: iPhone 6.9" (1320 × 2868). iPad isn't required because Fuselock is iPhone only (`supportsTablet: false`).

Done: `store/screenshots/iphone-6.9/01-merge.png` … `05-board.png`, in this order (re-ordered after the 4.3(a) rejection so Fuselock's own mechanics come first). To remake them, see `scripts/store-screenshots/capture.mjs` (it replays each level's winning plan in the web build) and `compose.mjs`.

| # | Screen | Caption | Subcaption |
|---|---|---|---|
| 1 | Level 25 right after a ×3 merge | Merge to save moves | Clear a whole block in one move |
| 2 | Level 130: fuses, locks, ice, spinners, chains | Beat the burning fuses | Plus locks, ice, spinners and chains |
| 3 | Level 40 cleared with 3 stars | Three goals, three stars | No mistakes, par moves, target score |
| 4 | Daily Fuse result with the share grid | A new Daily Fuse every day | Same board for everyone |
| 5 | Level 40 in progress, with merged blocks and locks | Plan every move | Every level has a move limit |

## Age rating

Answer **Yes** to **Advertising**: Fuselock shows AdMob ads, and Apple rejected the first submission for leaving it at No. Answer **None / No** to every other content question (violence, gambling, mature themes and so on), and **No** to unrestricted web access and user-generated content. Use whatever rating App Store Connect then shows (expected **4+**). Don't pick **Made for Kids**: Fuselock's ads use the advertising ID with the player's permission, which the Kids category doesn't allow.

## App Review notes

```
Fuselock is an original puzzle game, designed and written by me as a solo developer (no template or purchased code, and no similar apps on any account). Its core is merging tiles to beat a move limit, with burning fuse tiles, color locks, ice, spinners, chain reactions, three star goals per level and a Daily Fuse puzzle. No account or sign-in is needed.

Ads: rewarded video ads (for hints and continues) and occasional interstitials between levels (from level 10, every 3rd level) are served by Google AdMob. The app asks for App Tracking Transparency permission before ads start. AdMob may not serve ads to the review device; in that case hints and continues are given for free after a short wait.

In-app purchase: Fuselock Pro (fuselock.pro), a one-time non-consumable purchase. Open it from the Pro button at the bottom of the home screen. It removes ads and unlocks 3 free hints a day, free continues, past Daily Fuses (Pro → Past Daily Fuses, or from a Daily Fuse result) and the tile themes (Themes button on the home screen). Restore purchase is on the same Pro screen.
```

## App preview video

`store/video/fuselock-app-preview.mp4`: 27.9 s, 886 × 1920 (iPhone 6.9" portrait), H.264 at 30 fps, AAC stereo. It's real play only, with no device frame or captions, which App Store previews require:

1. Level 25: merges, including a ×3 block (0–7 s)
2. Level 130: clears, an ice crack, spinners turning and a chain reaction (7–13 s)
3. Level 23: the last taps, with chain reactions, then the three-star card (13–22 s)
4. The Daily Fuse finished, ending on its result card (22–28 s)

The sound is the game's own effects, placed under each tap. Upload it in the iPhone 6.9" media slot and set the **poster frame** to about 3 seconds, while level 25 is full of tiles and merged blocks. To remake it, see `scripts/store-screenshots/record.mjs` and `preview.mjs`.

## Product page header and search results (iOS 27)

Optional assets, uploaded in App Store Connect's Asset Library. Specs are from Apple's "Creative assets specifications".

| Asset | File | Format |
|---|---|---|
| Product page header image | `store/creative/header.png` | 3840 × 1646 (21:9), PNG, no alpha. Icon, name and tagline sit inside the 1646 × 661 safe area. |
| Search result video | `store/creative/search-result.mp4` | 2880 × 1920 (3:2), H.264 at 30 fps, 22 s, no audio (Apple plays it muted, on a loop). |

The search video puts live gameplay (merges, level 130's special tiles, a three-star win) between the icon and "Slide. Merge. Beat the fuse." It has no prices, URLs or copyright symbols, as Apple's asset guidelines require. To remake them: `node art.mjs && node search.mjs` in `scripts/store-screenshots/` (after `preview.mjs`).
