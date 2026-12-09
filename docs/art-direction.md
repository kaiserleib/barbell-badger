# Art Direction: Barbell Badger

A night-gym look on the scaffold's dark violet glass: deep indigo backgrounds, cyan and gold UI text, and one warm red that means "a set". Brick, the grey badger in a red sweatband, is the only character and the only large sprite. What must always read at a glance: which sets are done, which came up short, and the rest clock. Everything is drawn in code at 240 px wide: string-grid pixel maps compiled by `src/gfx/sprite.ts`. **No image files.**

## Rules
1. **15-bit color.** Every palette color is representable in SNES BGR555 (each channel a multiple of 8). `gfx/palette.ts` provides `snes()`, and a test asserts every palette entry is quantized.
2. **Ramps, not colors.** Each material is a ramp (`outline → dark → base → light → hot`), lit from the top-left.
3. **Outlines** are 1 px, the darkest step of the sprite's own ramp, never pure black.
4. **No anti-aliasing, no sub-pixel drawing.** Integer coordinates; circles via `r.circle` or filled rects, never smoothed arcs.
5. **Readability hierarchy:** set circles > the rest clock > Brick's bubble > lift names and weights > dim labels > background. Backgrounds stay at or under 35% value.
6. **Red means a set.** `RED` is used for set circles and nothing else on the workout screen (DISCARD and delete use `PINK`).

## Palette

The scaffold's kit (`src/gfx/palette.ts`) stays. This app's roles:

| Role | Color |
|---|---|
| Background (also `themeColor` in `game.config.json`, `index.html`, the manifest and `capacitor.config.ts`) | `VOID.void` `#0d0221` |
| Panels and the bubble's fill | `VOID.indigo` `#261447` |
| Rule lines, empty circle rings | `VOID.grid` `#541388`, `VOID.haze` `#8a2ab0` |
| Lift names, list items | `ITEM` (`CYAN.light`) |
| Dim labels, targets in empty circles | `DIM` (`UI.textDim`) |
| Streak, gold headings, CURRENT | `GOLD` (`UI.textGold`), `BANDS_GOLD` |
| A made set | `RED.base` `#e03030` fill, `RED.light` top highlight row, `RED.outline` rim, reps in `WHITE` |
| A short set | `RED.dark` `#a01820` fill, reps in `PINK.light` |
| Weight up, rest done | `MINT.base` |
| Weight down, discard, delete, misses in history | `PINK.base` / `PINK.light` |
| Brick's bubble border | `YELLOW.base`; asleep: `VOID.haze` with `PINK.light` text |
| Brick | `BADGER` grey ramp, `SWEATBAND` red ramp (`src/art/brick.sprites.ts`) |

## Sprite list (ids are a contract)

`SPRITE_PREFIXES` in `tests/ids.test.ts` includes `brick`.

| Id | Size | Frames | Notes |
|---|---|---|---|
| `brick_idle` | 36×36 | 2 | breathing, 1 px bob; anchor bottom |
| `brick_blink` | 36×36 | 1 | eyes shut, 0.12 s every 2–5 s |
| `brick_talk` | 36×36 | 2 | mouth shut/open, 10 fps while typing |
| `brick_flex` | 36×36 | 2 | both arms up, grin; impressed |
| `brick_smug` | 36×36 | 1 | arms crossed, half-lidded; unimpressed |
| `brick_sleep` | 36×36 | 2 | sitting, eyes shut, Zs |
| `brick_face` | 24×24 | 1 | the head alone, for the app icon |
| `icon_life`, `icon_pause`, `ui_cursor` | 7×7 | 1 | scaffold |

Set circles are drawn with primitives, not sprites, because their size depends on the set count.

## Sizes

| Thing | Size (px) | Notes |
|---|---|---|
| Brick on home and results | 72×72 (2×) | feet on the given point |
| Brick in the workout footer | 36×36 (1×) | |
| Set circle | 15–30 diameter | `min(30, floor((224 − 4(n − 1)) / n))` |
| Bubble | 146–190 wide, 32–42 tall | 26 characters a row, 10 px rows |
| Buttons | at least 22 tall | 44 CSS px tap size is enforced by the menu |

## Backgrounds

Full screens use the scaffold's drifting-star backdrop (`drawBackdrop`). Overlays dim what is under them (`dim(r, 0.6)`) and draw a `drawPanel`.

## Motion and juice

| Moment | Reaction |
|---|---|
| A set made | `set_done`, light haptic, the circle pops: drawn 2 px larger for 0.1 s |
| A set short | `set_miss`, light haptic |
| Rest target reached | `rest_done`, medium haptic, the clock turns mint |
| Results streak | counts up over 0.8 s |
| Milestone | Brick flexes, `cheer`, "NEW MILESTONE!" blinks at 2 Hz |

No screen shake and no hitstop anywhere.

## Typography

The scaffold's `ui` font (8 px cell, proportional) for everything, `small` (3×5) for set weights under circles and the header timer. Upper case. Big numbers use `drawBigText` with `BANDS_GOLD` (streak) or `BANDS_CYAN` (titles, counts). Glyphs: A–Z, a–z, 0–9, `. , : ; ! ? - + × / % ( ) ' " < > = # * _ → ← ↑ ↓ ▶`.

## UI

The scaffold's window style: dark glass panels with a violet two-tone border, the pink select bar behind the focused item, a 1 px press nudge. Headers are a 30 px dark band with the title in `BANDS_CYAN` and a `←` back button at the left.

## App icon

Brick's face (`brick_face`) centered on `VOID.void`, with the red sweatband reading clearly at small sizes (`tools/pwa/icons.ts`, T10).
