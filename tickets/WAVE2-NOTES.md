# Wave 2 notes

Wave 1 (T01 to T08) is merged into `main`. Build, test (412) and lint pass. Every wave-1 screen was checked headlessly only: no browser exists in this environment, and none may be installed without the user's yes. Read every wave-1 ticket's Notes before starting.

## What landed
- Real screens for Home, Workout, Weight, Results, Programs, StartWeights and Settings, each with a gallery section in `tools/sections/` (registered by glob, nothing to add).
- `src/lift/bots.ts` (not exported from `src/lift/index.ts`) and `docs/balance.md`. Anyone who changes `src/lift` or the programs must rerun `node tools/balance.mjs --write`, or the doc test fails.
- The arcade scaffold is gone. `src/input` exports only `input`, `attachInput`, `InputManager`, `UiEvent`. `DebugFlags` is `{ h, save, mute }`. `Settings` has no stick fields.
- The coordinator emptied the `planned` sfx list in `tests/ids.test.ts`; sounds handed over in an `sfx:` field now count as used.

## For T09 (integration)
Broken by T07 and yours to rewrite: `tools/release/screenshots.mjs` (imports the deleted autopilot, uses `?t`, `?god`, `__game`), `e2e/smoke.spec.ts`, `e2e/helpers.ts`. T09 also owns these small fixes, outside its usual paths:
- `docs/design.md`: the plate example under the weight overlay is wrong (185 lb on a 45 bar is 45 and 25 a side). Record the calls wave 1 made where the design was silent or differs: T05's SAVE on the current program edits only the changed lifts and keeps the rotation (keep it); T02's `AT` in place of `@` (the font has no `@`); T06's 15 s steps on all rests.
- `docs/mobile.md`: drop the stick, HUD and sim-bot lines.
- `src/lift/workout.ts` `summarize` prints a weight of 0 as "0"; home swaps it for "BW" itself. Fix it in `summarize` if every caller wants BW, and rerun the balance script if output changes.
- Dead leftovers from T07: `icon_life`, `icon_pause` in `src/art/icons.sprites.ts`; `Loop.hitstop()` and `Layout.playfieldOffsetY` in `src/engine`; the `tools/ads` line in `.gitignore`; old contract names in `tickets/TEMPLATE.md`.
- Gallery sections that set up their own save must swap it in before each draw (T02's pattern), since the save API is global.

Do **not** change the progression engine. These T08 findings wait for the user's call and go in your Notes as open questions: kg progresses about 10% faster than lb; Madcow's heavy day uses the `none` rule so a missed Monday top set never counts; a 10% deload rounds to one step or nothing at light weights; 5/3/1's `cycle` rule fails a cycle on any missed set; the 33 lb bar leaves weights plates can't make. Also open: no music plays anywhere (music volume defaults to 0).

Visual checks each wave-1 ticket asked for, if a browser becomes available: home on every `?save=` at `?h=400` and `?h=520`; `?save=lifting` workout scrolling on Madcow and an 8-lift custom day; the weight overlay from the workout's weight button; results after FINISH; both program screens; settings.

## For T10
`tools/pwa/icons.ts` already draws `brick_face` on the starry background (T07 swapped it off the placeholder sprite); finish it as the ticket says. `README.md` still describes the arcade game.
