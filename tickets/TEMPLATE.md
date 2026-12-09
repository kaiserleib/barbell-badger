# TNN — Title
Status: todo | in-progress | done
Wave: N · Depends on: TNN, TNN · Blocks: TNN

## Goal
One or two sentences: what exists when this is done, and why it matters to the app.

## Owns
The paths this ticket creates and edits (`src/scenes/<Screen>.ts` and its model, `src/content/<feature>.ts`, `tools/sections/<screen>.ts`…). Everything else is read-only, apart from any one-line registrations listed here.

## Read first
The sections of `docs/design.md` and `docs/art-direction.md` this ticket implements, and any existing code worth reading before starting.

## Requirements
1. Numbered and specific, with the numbers from the design doc (sizes in px, speeds in px/s, times in s).
2. Name the scene and its `flow` entry, its item ids, and the save API calls it makes (`src/meta`).
3. Name every sfx and sprite id it uses, and every line mood of Brick's it says.
4. Where its tunables live (`src/content/`, or beside the engine's data in `src/lift`).

## Tests
The behaviors that must have Vitest coverage (pure logic beside the source, a screen's logic in its model file such as `workoutView.ts`), and what the gallery section must show for visual work.

## Acceptance criteria
- [ ] Observable outcomes, one per box, each checkable by a test, the gallery, or the running game
- [ ] …
- [ ] build, test, lint pass; committed

## Out of scope
What a reader might expect here that belongs to another ticket (name it).

## Contracts touched
Which of the contracts in `docs/tech-stack.md` → "This app's contracts" (`src/lift`, `src/meta`, `src/coach`, `src/scenes/flow.ts`, `src/scenes/common.ts`, `Renderer`, `Scene`, `MenuScene`, `UiEvent`, the dev hooks) this ticket reads or extends, as planned by the coordinator.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, flow entries, model functions), decisions made where the brief was open, what was not verified, and follow-ups.
