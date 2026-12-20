# Tech Stack & Architecture — Barbell Badger

Unlike `design.md` and `art-direction.md`, this document describes what **already exists** in the app. Keep it true: when a contract changes, change it here in the same commit.

## Decision summary

| Concern | Choice |
|---|---|
| Language | **TypeScript** (strict, `noUncheckedIndexedAccess`) |
| Build / dev server | **Vite**, Node ≥ 22.12 |
| Rendering | **Canvas 2D** at a fixed low logical resolution, nearest-neighbor upscaled. No framework. All drawing goes through the `Renderer` interface. |
| Art | **Procedural pixel art in code**: string-grid sprites → cached offscreen canvases. No image files. |
| Audio | **Web Audio**: sfxr-style layered presets and a 4-channel step sequencer (two pulses, triangle, noise drums). No audio files. |
| Screens | A scene stack of `MenuScene`s driven by a fixed 60 Hz loop; routing through `flow`. |
| Logic | The progression engine (`src/lift`): pure, deterministic functions, fully covered by Vitest. |
| Tests | **Vitest** (unit), **Playwright** (browser smoke test) |
| Web | **PWA** on GitHub Pages: generated icons, hand-written service worker |
| Mobile | **Capacitor 8** wrapping the same `dist/` (see `docs/mobile.md`) |

**Why no framework:** the art pipeline is procedural, so an asset pipeline is dead weight; the engine is pure so subagents can verify their work with unit tests and scripted lifters; and small plain modules behind written contracts are what parallel agents work best on.

## Commands

```
npm run dev        # vite --host (reachable from phones on the LAN)
npm run build      # tsc --noEmit && vite build
npm run test       # vitest run
npm run lint       # eslint + prettier --check
npm run format     # prettier --write
npm run e2e        # playwright smoke (starts its own dev server; E2E_PORT overrides the port)
```

In a fresh git worktree there is no `node_modules`: run `npm ci` there (or symlink the main checkout's). `npm ci`, not `npm install`: older npm versions fail to resolve this dependency set from scratch but install from the lockfile fine.

## Mobile-port requirements (built in from day one)

- **Input:** Pointer Events only (no separate mouse and touch paths). `touch-action: none` on the canvas. No hover-dependent UI. Tap targets ≥ 44 CSS px.
- **Viewport:** `viewport-fit=cover`, honor `env(safe-area-inset-*)`, no pinch-zoom, double-tap zoom or pull-to-refresh. Portrait.
- **Lifecycle:** auto-pause the loop on `visibilitychange` / `pagehide` (and Capacitor `App.pause`), and flush the save then. Never run a catch-up burst of ticks after resume; time-based state (the rest clock) reads `Date.now()`.
- **Audio:** create or resume the `AudioContext` inside the first user gesture. Respect the mute and volume settings.
- **Frame rate:** fixed 60 Hz updates, decoupled from display refresh (60/90/120 Hz). Catch-up capped at 5 steps.
- **Performance:** keep per-frame drawing free of avoidable allocations. Target: 60 fps on a 2021 mid-range Android phone.
- **Persistence:** only through `platform.storage` (localStorage on the web, Preferences in the native shell).
- **Platform services** (`src/platform/`): storage, haptics, lifecycle, orientation and the store sit behind small interfaces with web and Capacitor implementations. `Platform.leave` (optional, native only; added at stage 7) is what Android's Back does on home.

## Display & resolution

- **Buffer:** **240 px wide** and **400..520 px tall** (`engine/display.ts`), the height following the phone's aspect. Screens lay out for any height in that range (check `?h=400` and `?h=520`).
- **Scaling:** the frame is drawn to an offscreen canvas at logical resolution, then blitted with smoothing off: an integer scale if it fills ≥ 85% of the width, otherwise fractional nearest-neighbor, letterboxed.
- **Coordinates:** origin at the buffer's top-left, +y down. `Renderer` primitives add `offsetY` and `shakeX/Y`; the app leaves them at 0 (`MenuScene` zeroes them around its draws), so screens draw in buffer coordinates.

## Layout

```
game.config.json          the app's identity: slug, name, bundle id, publisher, site
index.html                app entry (mobile meta tags)
src/
  main.ts                 boot: display, loop, scenes, input routing, platform, dev hooks
  config.ts               GAME_NAME, GAME_VERSION, PRIVACY_URL (from game.config.json, package.json)
  engine/                 loop, display, scene stack, rng (seeded PRNG for presentation), math
  lift/                   the progression engine: programs, schemes, rules, streak, units (pure)
  meta/                   save schema, SaveStore, the app-wide save API
  coach/                  Brick on screen: sprite poses, typed bubble, line picking, home mood
  content/                data tables: Brick's lines (brick.ts)
  scenes/                 Boot, Home, Workout, Weight, Results, History, Entry, Program, StartWeights,
                          Custom, LiftPicker, Slot, Settings, Confirm; flow.ts (routing), common.ts
  ui/                     menu model, MenuScene base, drawing helpers, logo, settings model, debug saves
  gfx/                    renderer (renderer.ts), sprites, sprite cache, fonts, palette, ui widgets
  art/                    *.sprites.ts (sprite definitions), grid helpers
  audio/                  mixer, sfx presets, sequencer, songs/
  input/                  pointer routing (Pointer Events → logical buffer px) and menu keys
  platform/               storage, haptics, lifecycle, orientation, store: web/ and capacitor/
  debug/                  dev URL flags
tools/                    gallery and audio dev pages, PWA plugin, release tooling
tests/                    cross-module specs (id audit, lint rule, PWA). Unit tests sit beside source.
e2e/                      Playwright
docs/, tickets/           design, contracts, the work
```

## This app's contracts

Barbell Badger is a training log, not an arcade game: there is no world simulation. Its contracts are:

| Contract | File | What it is |
|---|---|---|
| The lift model | `src/lift/types.ts` | `Program`, `Track`, `TrackState`, `Slot`, `Scheme`, `Rule`, `WorkSet`, `WorkLift`, `Change`, `Unit` |
| The engine | `src/lift/engine.ts`, `workout.ts`, `streak.ts`, `units.ts`, `custom.ts` | pure functions: `startStates`, `prescribe`, `progress`, `restFor`, `startWorkout`, `tapSet`, `withDone`, `withTrackWeight`, `setsDone`, `finishWorkout`, `summarize`, `attendance`, `isMilestone`, `roundWeight`, `platesPerSide`, `stepFor`, `incIn`, `fmtWeight`, `customToProgram` |
| Programs and lifts | `src/lift/programs.ts`, `library.ts` | `BUILT_IN`, `CUSTOM_ID`, `LIFTS`, `liftName` |
| The save API | `src/meta/index.ts` | see `docs/design.md` → "The save" |
| Brick | `src/coach/` | `Brick` (sprite, typing bubble, poses), `lineFor`, `homeMood`; lines in `src/content/brick.ts` |
| Routing | `src/scenes/flow.ts` | one entry per screen; data types `StartWeightsData`, `WeightData`, `EntryData`, `LiftPickerData`, `SlotData`, `ConfirmData`, `Finished` |
| Shared screen parts | `src/scenes/common.ts`, `ConfirmOverlay.ts` | header, back item, weight labels, `clock`, `Scroller` |

Besides these, `src/gfx/renderer.ts` (`Renderer`), `src/engine/scene.ts` (`Scene`, `ScenePointer`), `src/ui/menuScene.ts` (`MenuScene`, `UiScene`) and `src/input` (`UiEvent`) are shared by every screen. Change any of them only additively and record it in your ticket's "Contract changes" section.

Import `src/lift` through its `index.ts`. Scenes read and write the save only through `src/meta`. `Date.now()` is the clock for workouts and rest; `dayNumber()` the clock for attendance. `Math.random()` is fine in presentation (Brick's line picking) and banned in `src/lift` by lint.

### `Renderer` (`gfx/renderer.ts`)
`sprite(id, x, y, opts?)`, `rect`, `text(str, x, y, { color, align, shadow, font })`, `circle`, plus `offsetY`, `shakeX/Y`, `width`, `height` and the raw `ctx`. Sprite positions are centers, rounded to whole pixels at draw time. A missing sprite id draws nothing.

### Input (`src/input`)
`main.ts` attaches the one `InputManager` to the canvas. Every Pointer Event reaches the top scene's `onPointer` as a `ScenePointer` in logical buffer px (touch and pen presses are captured so a scroll drag keeps reporting off the canvas). Keys become `UiEvent`s for the top `UiScene`: `confirm` (Enter, Space), `pause` (Esc, P; menus treat it as back) `nav` (arrows, repeating while held; WASD through `bindWasdNav` in `src/ui/keys.ts`) and `char` (digits, `.` or `,`, Backspace, for the number pad; T11). There is no hover-dependent UI.

## Rules of the road

- Import only from `engine/`, `gfx/`, `content/`, `platform/`, and another folder's `index.ts`. Never another feature's internals.
- `src/lift` is pure and deterministic: no DOM, time passed in by the caller (`Date.now()`, a day number; `dayNumber()` only defaults to today), no `Math.random()` (lint enforces it; `tests/lint-rules.test.ts` proves the rule fires). Anything random there takes a seeded rng (`src/engine/rng.ts`) as an argument.
- Tunables live in `src/content/` or beside the engine's data (`src/lift/programs.ts`, `library.ts`), not inside screen code.
- Sounds: `playSfx(id)` (or `sfx(id)` from `src/ui` for menu sounds). Ids are the keys of `SFX` in `src/audio/presets.ts`; an unknown id warns once and is silent. Songs: `playSong(id)` / `fadeTo(id)` (ids: `src/audio/songs/index.ts`). Song format: one step string per channel (`p1`, `p2`, `tri`, `noise`), notes like `C4`, `.` rest, `-` hold; see `src/audio/songs/theme.ts`. Nothing requests a song yet.
- Haptics: `platform.haptics.impact(kind)`, only when `getSettings().haptics` is on.
- Saves: read and write through `src/meta` (`getSave`, `updateSettings`, `saveWorkout`…), never storage directly. Every field is normalized on load and unknown fields are dropped, so add fields with defaults and remove them freely: old saves still load.
- Menus extend `MenuScene` (`src/ui/menuScene.ts`); scene changes go through `flow` (`src/scenes/flow.ts`) and `later()`.

## Dev URL flags

Parsed in `src/debug/flags.ts`. Dev builds only.

| Flag | Effect |
|---|---|
| `?save=fresh` / `all` / `late` / `asleep` / `lifting` | A throwaway in-memory save (`src/ui/debugSaves.ts`, described in `docs/design.md` → "Dev moments"). The stored save is untouched |
| `?mute` | Start with audio muted |
| `?h=480` | Force the logical buffer height (400..520), for layout checks |

## Dev hooks

On `window` in dev builds (`src/main.ts`). **This is a contract**: `e2e/helpers.ts` and `tools/release/screenshots.mjs` rely on these names and shapes.

| Hook | Shape |
|---|---|
| `__scene.name()` | Class name of the top scene: `'BootScene'`, `'HomeScene'`, `'WorkoutScene'`, `'WeightOverlay'`, `'ResultsScene'`, `'HistoryScene'`, `'EntryOverlay'`, `'ProgramScene'`, `'StartWeightsScene'`, `'CustomScene'`, `'LiftPickerOverlay'`, `'SlotOverlay'`, `'SettingsOverlay'`, `'ConfirmOverlay'`, `'NumPadOverlay'` |
| `__scene.depth()` | Scenes on the stack |
| `__scene.items()` | The top menu's items: `{ id, x, y, w, h, cssX, cssY }[]` (buffer px, plus the CSS-px centre to click); `[]` outside menus |
| `__scene.flow` | The scene router (`flow.home()`, `flow.workout()`…) |
| `__scene.streak()` | The live streak (`attendanceNow().streak`), the number home shows |

## Testing

- Pure logic gets Vitest unit tests beside the source; screens put their logic in a pure model file (`workoutView.ts`, `resultsModel.ts`…) and test that.
- Scripted lifters (`src/lift/bots.ts`, T08) run a program for a simulated year to check progressions, deloads and the streak.
- `tests/ids.test.ts` audits sfx, song and sprite ids across the source; `tests/lint-rules.test.ts` proves the determinism lint rule fires; `tests/pwa.test.ts` checks the icons and service worker.
- `e2e/`: Playwright, driven through `window.__scene`.

## Tools

- `tools/gallery.html`: every palette, font and sprite, plus sections dropped into `tools/sections/` (each calls `registerGallerySection`; screens draw themselves there with a crafted save). Sprites in any `src/**/*.sprites.ts` appear automatically. Any `tools/*.html` page is built and served without config.
- `tools/audio.html`: mixer, every sfx preset with a pitch slider, songs, a voice-limiter stress test.
- `tools/pwa/`: icons rendered from sprites, the service worker and the Vite plugin that emits both.
- `tools/release/`: store screenshots, feature graphic, App Store Connect scripts, `ios.sh`, `android.sh`. All read the app's identity from `game.config.json` (`config.mjs`).

## Deploy

Push to `main` → `.github/workflows/pages.yml` runs lint, test and build and publishes `dist/` to GitHub Pages. Vite's `base` is `'./'` and every URL in the manifest, service worker and HTML is relative, so the same build works at `https://<user>.github.io/barbell-badger/`, on the LAN and inside the Capacitor shell.
