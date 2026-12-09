# T07 — Retire the arcade scaffold
Status: todo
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
- [ ] No `src/sim`, `src/game`, `src/content/placeholder.ts`, placeholder sprites, `catch`/`hit`/`game_over` presets, stick, ads or autopilot remain
- [ ] Keyboard and pointer still drive every menu; `?save=` and `?mute` work
- [ ] `vite build` output is smaller (note before/after sizes in Notes)
- [ ] docs describe what exists
- [ ] build, test, lint pass; committed

## Out of scope
`e2e/**` and `tools/release/**` (T09 rewrites them for the app). Screen files owned by other wave-1 tickets.

## Contracts touched
Deletes the scaffold's contracts (`src/sim/types.ts`, `src/sim/world.ts`, `src/engine/events.ts`, `src/game/module.ts`); none of this app's contracts.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
