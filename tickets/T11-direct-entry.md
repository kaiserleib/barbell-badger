# T11 — Type a weight
Status: todo
Wave: 3 · Depends on: T03, T05 · Blocks: none

## Goal
Kaiser asked: "I also find it frustrating to click +5 many times - let's allow direct entry as well as + or -". Everywhere a weight is set with −/+ (start weights and the weight overlay), a tap on the number opens a number pad, so 225 is typed in four taps instead of thirty-six presses of +5. The −/+ buttons stay as they are.

## Owns
`src/scenes/NumPadOverlay.ts` and `src/scenes/numPad.ts` (pure model) with `src/scenes/numPad.test.ts`; `tools/sections/numpad.ts`; edits to `src/scenes/StartWeightsScene.ts` and `src/scenes/WeightOverlay.ts` to open it; one `flow.numPad` entry in `src/scenes/flow.ts`; the digit-key plumbing in `src/input/keyboard.ts`, `src/input/input.ts` (and their tests); a short "Typing a weight" paragraph in `docs/design.md` under Screens.

## Read first
`docs/design.md` → "Weight" and "Program"; `src/scenes/WeightOverlay.ts`, `src/scenes/weightModel.ts` (how stepping snaps to the grid and floors at the bar); `src/scenes/StartWeightsScene.ts`; `src/scenes/SlotOverlay.ts` and `SettingsOverlay.ts` for the overlay style; `src/ui/menuScene.ts`, `src/ui/menu.ts`; `src/input/input.ts`, `src/input/keyboard.ts`; `src/lift/units.ts` (`roundWeight`, `stepFor`, `fmtWeight`).

## Requirements
1. **The pad.** `NumPadOverlay` (a `MenuScene` overlay, backdrop off, drawn over the screen that opened it), data `{ title, value, unit, min, snap, onDone }`, where `snap(n)` returns the weight that will actually be used and `onDone(n)` receives it. Layout: the title (lift name), the typed value large in gold with the unit beside it, a 3×4 grid of keys `1 2 3 / 4 5 6 / 7 8 9 / . 0 ⌫` (item ids `k1`…`k9`, `k0`, `kdot`, `kback`), then OK (`ok`) and CANCEL (`cancel`). Keys at least 44 px wide and 28 px tall so a thumb hits them. Fits at `?h=400`.
2. **Typing.** It opens showing the current value, selected: the first key pressed replaces it (as a calculator does after =); ⌫ after that deletes one character. At most one `.`, at most one digit after it, at most 4 digits before it. An empty value shows a dim `0` and OK is disabled.
3. **Snapping.** Under the value, a dim line shows what will be used when it differs from what was typed: "ROUNDS TO 137.5" for an off-grid number, "BAR IS 45" when under the bar (the floor is `min`). OK calls `onDone(snap(n))` and closes. CANCEL, Esc and a tap outside the panel close without a change.
4. **Keyboard.** On desktop, digits (top row and numpad), `.`/`,`/numpad decimal, Backspace, Enter (= OK) and Esc work in the pad. This needs a new `UiEvent` kind (for example `{ kind: 'char'; ch: '0'…'9' | '.' | 'back' }`) routed through `keyAction`/`handleKey`; keep every existing scene's `onUi` compiling (handlers that switch on `kind` should ignore the new kind). Typing a digit while a weight row or the overlay's value is focused opens the pad with that digit already typed.
5. **Where it opens.**
   - `WeightOverlay`: a tap on the value (item `value`) or Enter on it opens the pad titled with the lift name; `snap` uses the same grid and floor as the overlay's own stepping; the result becomes the overlay's value (the user still picks TODAY ONLY or FROM NOW ON).
   - `StartWeightsScene`: a tap on a row's number, or Enter on a focused row (`r{k}`), opens the pad for that track; the result becomes that row's value (START/SAVE still commits). Today a tap on the row only focuses it so a stray tap never changes a number; keep that for the lift name part and open the pad only from the number, so there is still no accidental change (the pad itself can be cancelled).
   - Not the custom editor's sets/reps/increment fields (small numbers, −/+ is fine).
6. **Sound.** `ui_move` on a key, `ui_confirm` on OK, `ui_back` on cancel, as other overlays do.

## Tests
`numPad.test.ts`: replace-on-first-key, backspace, one decimal, digit limits, empty disables OK, the snap line text for off-grid / under-bar / exact values, lb and kg. Scene tests in the style of the existing headless ones: tapping the value on the weight overlay and on a start-weights row opens the pad (top scene is a `NumPadOverlay`), typing 2-2-5 + OK sets 225, a char UiEvent while a row is focused opens the pad pre-typed, Esc cancels with no change. `input.test.ts`: digit, period, comma, numpad and Backspace codes produce the char events, and existing keys are unchanged.

## Acceptance criteria
- [ ] Tap the squat's weight in a workout → weight overlay → tap the number → pad; 2 2 5 OK → the overlay shows 225 and its plates
- [ ] Start weights: tap a row's number → pad; typed value lands on that row; −/+ still work
- [ ] 137 in lb (2.5 lb plates) shows "ROUNDS TO 135" and OK sets 135; 20 on a barbell shows "BAR IS 45"
- [ ] Keyboard digits/Backspace/Enter/Esc work in the pad
- [ ] gallery section added; build, test, lint pass; committed

## Out of scope
A native `<input>` over the canvas (iOS zooms on focus and the canvas is scaled; the pad keeps the pixel look). Custom editor fields. Plate math changes.

## Contracts touched
`UiEvent` (new kind), `flow` (new entry), `MenuScene` (read).

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
