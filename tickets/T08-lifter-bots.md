# T08 — Lifter bots and the balance table
Status: todo
Wave: 1 · Depends on: T00 · Blocks: T09

## Goal
Scripted lifters run every built-in program for a simulated year through the real engine, so we know the progressions, deloads, waves and streak behave as designed, and a table in `docs/balance.md` shows it.

## Owns
`src/lift/bots.ts`, `src/lift/bots.test.ts`, `docs/balance.md`, `tools/balance.mjs` (optional script that prints the table).

## Read first
`docs/design.md` → "The progression engine", "Attendance and the streak", "Balance"; `src/lift/*.ts` and `src/lift/engine.test.ts` for how the engine is driven.

## Requirements
1. A lifter model: `Lifter { name, decide(set, ctx): number }` returning reps done for a prescribed set, from its own seeded rng (write a tiny mulberry32 inside `bots.ts`; no `Math.random()`). Lifters: `perfect` (always makes every rep; AMRAP target + 3), `realistic` (a true 5-rep max per lift that starts at the program's start × 1.4 and grows 0.5% a week; reps done follow an rep-max curve such as Epley from that max, capped at the target except on AMRAP), `skipper` (perfect, but misses every fourth week entirely).
2. `simulate(program, lifter, weeks, opts)`: schedules workouts on the program's days of the week (3×: Mon/Wed/Fri; 4×: Mon/Tue/Thu/Fri; custom: spread evenly), runs `startWorkout` → marks → `finishWorkout` with the real `Gear`, tracks attendance with `attendance()`, and returns per-week rows: each track's weight, deloads, misses, streak.
3. Assertions in `bots.test.ts`: the five balance targets in the design, plus: no weight is ever NaN, negative or under the bar; kg runs mirror lb runs within rounding; 5/3/1 `count` advances once per lift session; a Madcow light day never moves a track.
4. `docs/balance.md`: for each built-in program × lifter, the start and week-12, 26 and 52 working weights per main lift, the number of deloads, and the longest streak, plus a short paragraph on anything surprising. Generate it with `tools/balance.mjs` or by hand from the test output, and say which.
5. If a target fails because the engine is wrong, don't change `src/lift` in this ticket: write the failing case as `it.todo` or a skipped test with the evidence, and report it in Notes as a follow-up.

## Tests
As above; the bots run in well under a second each.

## Acceptance criteria
- [ ] All five design targets have passing tests (or a documented engine bug with evidence)
- [ ] `docs/balance.md` has the table
- [ ] build, test, lint pass; committed

## Out of scope
Changing the engine or the programs.

## Contracts touched
Reads `src/lift`.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
