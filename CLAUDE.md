# Barbell Badger

A barbell workout log with a badger coach, mobile-first, developed in the browser and wrapped for iOS and Android with Capacitor. Stamped from game-factory. Built docs first, contracts before features, then self-contained tickets run in dependency waves by parallel subagents.

**Read before working:**
- `docs/design.md`: game design, numbers, content roster
- `docs/tech-stack.md`: stack, layout, **contracts**, rules of the road, dev flags and hooks
- `docs/art-direction.md`: pixel art rules, palette, sprite id list
- `tickets/README.md`: ticket index, dependency waves, rules for every ticket

This app has no world simulation: the logic is the progression engine in `src/lift` (pure, tested) and the screens are `MenuScene`s in `src/scenes`. The scaffold's arcade parts (world, modules, HUD, stick, events, placeholder game, bots, ad tooling) were removed in T07; see `docs/tech-stack.md` → "This app's contracts".

## Conventions
- TypeScript strict. Vite. Vitest. No framework. Canvas 2D, 240 px wide and 400..520 px tall in logical px.
- **All art is code.** Sprites are string-grid pixel maps compiled by `src/gfx/sprite.ts`. Don't add image or audio files.
- **`src/lift` is pure and deterministic.** No DOM, no `Math.random()` there (lint enforces this); time comes in from the caller.
- **Tunables live in `src/content/`** or beside the engine's data (`src/lift/programs.ts`, `library.ts`), not in screen code.
- **Don't import another feature folder's internals.** Import only from `engine/`, `gfx/`, `content/`, `platform/`, and a folder's `index.ts` exports. Scenes touch the save only through `src/meta`.
- **Contracts** (`docs/tech-stack.md` → "This app's contracts": `src/lift`, `src/meta`, `src/coach`, `src/scenes/flow.ts`, `src/scenes/common.ts`, plus `Renderer`, `Scene`, `MenuScene` and `UiEvent`) change only additively. Note any change in your ticket's "Contract changes" section.
- **The dev hooks are a contract too** (`docs/tech-stack.md` → "Dev hooks"): e2e and store screenshots depend on `window.__scene`.
- Pointer Events only for input, and mobile constraints always apply (see tech-stack.md, "Mobile-port requirements").
- The game's name, slug and bundle id come from `game.config.json`. Don't hardcode them elsewhere.
- Match the existing code style. Keep comments sparse and explain *why*, not what.

## Commands

```
npm run dev        # vite --host (reachable from phones on the LAN)
npm run build      # tsc --noEmit && vite build
npm run test       # vitest run
npm run lint       # eslint + prettier --check
npm run format     # prettier --write
npm run e2e        # playwright smoke
```

In a new worktree, run `npm ci` first.

## Definition of done (every ticket)
`npm run build`, `npm run test` and `npm run lint` pass. New logic has Vitest coverage where it is pure. Visual work appears in `tools/gallery.html` (a file in `tools/sections/`) or its own tools page. The ticket's acceptance boxes are ticked, its `Status:` is `done`, and the work is committed. Say plainly what was not verified.
