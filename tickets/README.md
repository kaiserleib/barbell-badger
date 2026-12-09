# Tickets

Each ticket is a self-contained brief for one subagent. Tickets inside a wave run **in parallel**, each in its own git worktree; the coordinator merges a wave before starting the next. Tickets are written from `TEMPLATE.md`.

## Waves

```
Wave 0  T00 engine, save, Brick, routing, stubs, docs           (coordinator: done)

Wave 1  T01 home        T02 workout       T03 weight overlay   T04 results
        T05 programs    T06 settings      T07 retire the arcade scaffold
        T08 lifter bots and balance

Wave 2  T09 integration: review the early screens, e2e, screenshots, a full session in a browser
        T10 PWA, icon, theme, store text, README
```

Wave 0 landed more than contracts: before the switch to tickets, the coordinator wrote the progression engine (`src/lift`), the save (`src/meta`), Brick's sprites, lines and view (`src/art/brick.sprites.ts`, `src/content/brick.ts`, `src/coach`), the confirm overlay, and the history and custom-routine screens (`HistoryScene`, `EntryOverlay`, `CustomScene`, `LiftPickerOverlay`, `SlotOverlay`). Those five screens were written by a helper without a ticket; T09 reviews them against `docs/design.md`.

| ID | Title | Wave | Depends on | Status |
|---|---|---|---|---|
| T00 | Engine, save, Brick, routing, stubs, docs | 0 | — | done |
| T01 | Home screen | 1 | T00 | done |
| T02 | Workout screen | 1 | T00 | done |
| T03 | Weight overlay and plates | 1 | T00 | done |
| T04 | Results screen | 1 | T00 | done |
| T05 | Program list and start weights | 1 | T00 | done |
| T06 | Settings for the gym | 1 | T00 | done |
| T07 | Retire the arcade scaffold | 1 | T00 | done |
| T08 | Lifter bots and the balance table | 1 | T00 | done |
| T09 | Integration, e2e and screenshots | 2 | T01–T08 | done |
| T10 | PWA, icon, theme and store text | 2 | T01–T08 | done |
| T11 | Type a weight (number pad) | 3 | T03, T05 | todo |

## Rules for every ticket

1. Read `CLAUDE.md`, `docs/design.md`, `docs/tech-stack.md` (especially "This app's contracts" and "Rules of the road"), `docs/art-direction.md` if you draw anything, and your ticket.
2. Stay inside your ticket's **Owns** paths. Everything else is read-only. If you truly need a change elsewhere, make the smallest additive change and list it under "Contract changes" in your ticket file.
3. Code against the contracts as written (`src/lift`, `src/meta`, `src/coach`, `src/scenes/flow.ts`, `src/scenes/common.ts`). If a contract is wrong, say so in your ticket's Notes rather than working around it silently.
4. Screens: extend `MenuScene`; change scenes only through `flow` inside `this.later(...)`; text upper case in the `ui` font; tap targets at least 22 px tall; draw in buffer coordinates for heights 400 to 520 (check both with `?h=400` and `?h=520`).
5. Every screen ticket adds a gallery section `tools/sections/<screen>.ts` that draws its scene with a crafted save (`useMemorySave(debugSave('all'))` or `'lifting'`), so it can be looked at without a phone.
6. Pure logic you add gets Vitest tests beside it. Don't edit `tests/ids.test.ts`: the coordinator updates its `planned` sfx list at merge.
7. Done means: `npm run build`, `npm run test` and `npm run lint` all pass; the acceptance boxes are ticked (an unticked box says honestly what was not verified); `Status: done`; your work is **committed** on your branch (messages start with the ticket id); and your final message lists what you built, any contract changes, and follow-ups.
8. Don't push, don't touch other branches, don't install dependencies or browsers.
