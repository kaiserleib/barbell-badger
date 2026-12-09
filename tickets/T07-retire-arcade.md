# T07 — Retire the arcade scaffold
Status: done
Wave: 1 · Depends on: T00 · Blocks: T09

## Goal
The app keeps only what a training log uses. The factory template's arcade parts (world simulation, game modules, HUD, the floating stick, placeholder art, sounds and events, sim bots, ad tooling) are deleted, so later readers aren't misled and the bundle shrinks.

## Owns
`src/sim/**`, `src/game/**`, `src/gfx/fx/**`, `src/input/**`, `src/engine/events.ts`, `src/content/placeholder.ts`, `src/content/index.ts`, `src/art/placeholder.sprites.ts`, `src/art/index.ts` (its placeholder import only), `src/audio/index.ts`, `src/audio/presets.ts` (placeholder presets only: `catch`, `hit`, `game_over`), `src/audio/*.test.ts`, `src/debug/**`, `src/main.ts`, `src/ui/applySettings.ts`, `src/ui/menuScene.ts` (its stick line only), `src/meta/schema.ts` (the `stickOpacity` / `stickRadiusScale` fields only), `tests/**`, `tools/ads/**`, `tools/autopilot.mjs`, `tools/sections/*` that draw only placeholder or fx content, `docs/tech-stack.md`, `CLAUDE.md`, `eslint.config.js` (rules that name deleted folders).

## Read first
`docs/tech-stack.md` (both the "This app's contracts" section and the scaffold's), `src/main.ts`, `src/ui/menuScene.ts`, `src/input/index.ts`, `tests/ids.test.ts`, `tests/lint-rules.test.ts`.

## Requirements
1. Delete the world, modules, HUD, placeholder game and its content, art, sounds and events, the floating stick and its settings, the fx package if nothing the app keeps uses it (haptics enabling may move into `applySettings`), the sim harness and bots, `tools/ads`, `tools/autopilot.mjs`, the `?god`, `?seed`, `?t`, `?sandbox` and `?debug` hitbox flags, and the `__game` and `__perf` dev hooks. Keep `?save`, `?mute`, `?h` and `__scene`.
2. Keep what the menus need from `src/input`: keyboard UI events (`onUi`, WASD nav) and pointer routing to scenes. Pointer Events only.
3. Keep the engine pieces the app uses (loop, display, scene stack); delete `rng`/`pool`/`events` only if nothing uses them.
4. `tests/ids.test.ts`: drop the event audit and the sim harness check; keep the sfx, song and sprite audits; set `SPRITE_PREFIXES` to what remains; keep the `planned` sfx list as it is (the coordinator empties it at merge).
5. Keep the lint rule that bans `Math.random()` only where it still means something (`src/lift`: the engine must stay deterministic); update `tests/lint-rules.test.ts` to match.
6. Old saves still load: dropping the stick fields from `Settings` must not reject a stored save that has them (`normalize` ignores unknown fields; check).
7. `docs/tech-stack.md` and `CLAUDE.md`: remove the scaffold's world, module, event, bot and ad sections, and describe what remains.

## Tests
Build, test and lint stay green with fewer tests; nothing the app does changes. Load `?save=all` in the dev server and click through home, workout, settings to confirm input still works (port 5107).

## Acceptance criteria
- [x] No `src/sim`, `src/game`, `src/content/placeholder.ts`, placeholder sprites, `catch`/`hit`/`game_over` presets, stick, ads or autopilot remain (one exception: `Settings.stickOpacity` stays until T06 lands, see Notes)
- [ ] Keyboard and pointer still drive every menu; `?save=` and `?mute` work: covered by unit tests and a dev-server module-graph check only; **not clicked through in a browser** (none in this environment, see Notes)
- [x] `vite build` output is smaller (note before/after sizes in Notes)
- [x] docs describe what exists
- [x] build, test, lint pass; committed

## Out of scope
`e2e/**` and `tools/release/**` (T09 rewrites them for the app). Screen files owned by other wave-1 tickets.

## Contracts touched
Deletes the scaffold's contracts (`src/sim/types.ts`, `src/sim/world.ts`, `src/engine/events.ts`, `src/game/module.ts`); none of this app's contracts.

## Contract changes
- **Deleted** the scaffold's contracts: `src/sim/types.ts`, `src/sim/world.ts`, `src/engine/events.ts` (`EventBus`, `GameEvents`), `src/game/module.ts`, plus `src/engine/pool.ts` (only the world used it). `src/engine/rng.ts` stays: `gfx/sprite.ts` and `gfx/spriteCache.ts` use it.
- `src/input`: now exports only `input`, `attachInput`, `InputManager` and `UiEvent`. Gone: `InputMode`, `StickState`, `InputSettings`, `DEFAULT_INPUT_SETTINGS`, `getInputSettings`, `setInputSettingsProvider`, `inputModule`, and on `InputManager` `mode`, `stick`, `now`, `writeIntent`, `consumeAction`, `consumePause`, `endTick`, `releaseStick`, `clear`, `handleMouseLeave`, `system`, `stickLayer`. `PointerMapper` is just `toLogical`; `cssLengthToLogical` is gone. `keyAction` returns `'nav'` (arrows and WASD) where it returned `'move'`; `KeyState`, `keyVector`, `isMoveKey` and the per-direction key lists are gone (`KEYS_ARROWS`, `KEYS_WASD` replace them). `handlePointer` now asks for pointer capture on every touch or pen press (it used to for the stick finger only).
- `src/audio/index.ts`: `attachAudio` removed. `src/audio/presets.ts`: `catch`, `hit`, `game_over` removed; `SFX_LIMITS` is now empty.
- `src/debug/flags.ts`: `DebugFlags` is `{ h, save, mute }`; `debug`, `perf`, `god`, `sandbox`, `seed`, `t` removed. `src/debug/overlay.ts` deleted.
- `src/meta/schema.ts`: `stickRadiusScale` and `STICK_RADIUS_SCALE_MIN/MAX` removed. Old saves that still carry the field load fine (`normalizeSettings` builds a fresh object and drops unknown fields; new test in `src/meta/schema.test.ts`).
- `src/ui/applySettings.ts` no longer touches haptics (it called the fx package's `setHapticsEnabled`, which only gated fx-driven haptics). Screens already gate `platform.haptics.impact` on `getSettings().haptics`, as `design.md` and T02 say.
- `src/ui/menuScene.ts`: `onPointer` no longer calls `input.releaseStick()`.
- `src/content/index.ts` re-exports `./brick` instead of `./placeholder`.
- Window dev hooks: `__game` and `__perf` removed; `__scene` unchanged.
- Lint: the `Math.random` ban now covers `src/lift/**` only (was `src/sim`, `src/game`, `src/content`); `tests/lint-rules.test.ts` matches.
- Outside my paths, two minimal edits so the build stays green:
  - `src/meta/schema.test.ts`: dropped the `STICK_RADIUS_SCALE_MAX` import and assertions (the constant is gone); the repaired-settings case now checks `restEasy` instead.
  - `tools/pwa/icons.ts` (T10's): it imported the placeholder sprites for the icon scene. It now blits `brick_face` at 2× in the middle of the same starry backdrop; T10 still redraws the scene per the art direction. `tests/pwa.test.ts` passes unchanged.

## Notes
- **`stickOpacity` stays in `Settings` for now.** `src/scenes/SettingsOverlay.ts` and `src/ui/settings.ts` (both T06's) still read it through the STICK slider; removing the field here breaks `tsc` on this branch. T06 removes the slider. Once both are merged, delete the field, its default and its normalize line in `src/meta/schema.ts` (commented there). Old saves keep loading either way.
- **Sizes** (`npm run build`, same machine): all JS in `dist/assets` 157,339 → 129,143 bytes (−18%), gzip -9 of the concatenation 54,523 → 44,480. The app's own chunks (`main` + `flow`) 103.4 kB → 84.6 kB (gzip 35.8 → 29.2 kB); the gallery chunk 15.3 → 6.3 kB. Whole `dist/` 182,714 → 151,500 bytes (the PWA icons also shrank a little with the simpler scene).
- **Not verified in a browser.** There is no browser in this environment and none was installed, so I could not click through home, workout and settings at `?save=all&mute` on port 5107, nor run e2e. What was checked instead: `InputManager` unit tests (pointer routing in logical px, capture, confirm/pause/arrow keys, keys claimed so the page doesn't scroll), the flags tests, and a script that started `vite --port 5107` and fetched the whole module graph from `/src/main.ts`, `/tools/gallery.ts` and `/tools/audio.ts` (104 modules, all 200, no transform errors). `?save=`/`?mute` parsing is unit-tested; BootScene's use of `flags.save` is unchanged.
- **No song plays anywhere in the app now** (and none did before this ticket either: only the placeholder game requested `theme`). The MUSIC slider therefore has no audible effect. The song audit in `tests/ids.test.ts` no longer requires at least one request. Someone (T01 home, or T09) should decide whether the theme plays, e.g. `playSong('theme')` once at boot.
- **Left for T09** (out of scope here): `e2e/smoke.spec.ts` and `e2e/helpers.ts` still drive the old arcade flow (stick, pause, `?seed=`); `tools/release/screenshots.mjs` imports `../autopilot.mjs` (deleted) and uses `?t`/`?god`/`__game`, so it fails to start until rewritten. Neither is type-checked or imported by the app, so build, test and lint pass.
- **Other leftovers outside my paths:** `docs/mobile.md` still has stick and HUD checklist lines and describes screenshots "flown by the sim bot"; `README.md` still describes the arcade placeholder (T10 rewrites it); `.gitignore` has an ad-output entry for `tools/ads`; `src/art/icons.sprites.ts` defines `icon_life` and `icon_pause`, which only the deleted HUD drew; `Loop.hitstop()` and `Layout.playfieldOffsetY` remain in `src/engine` unused; `tickets/TEMPLATE.md` still names the old contracts.
- Merge risk: T08's `src/lift/bots.ts` falls under the new `Math.random` lint ban; it should take a seeded rng (as its brief implies).

