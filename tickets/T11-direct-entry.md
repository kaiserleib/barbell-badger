# T11 — Type a weight
Status: done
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
- [x] Tap the squat's weight in a workout → weight overlay → tap the number → pad; 2 2 5 OK → the overlay shows 225 and its plates
- [x] Start weights: tap a row's number → pad; typed value lands on that row; −/+ still work
- [x] 137 in lb (2.5 lb plates) shows "ROUNDS TO 135" and OK sets 135; 20 on a barbell shows "BAR IS 45"
- [x] Keyboard digits/Backspace/Enter/Esc work in the pad
- [x] gallery section added; build, test, lint pass; committed

## Out of scope
A native `<input>` over the canvas (iOS zooms on focus and the canvas is scaled; the pad keeps the pixel look). Custom editor fields. Plate math changes.

## Contracts touched
`UiEvent` (new kind), `flow` (new entry), `MenuScene` (read).

## Contract changes
All additive.
- `UiEvent` (`src/input/input.ts`) gains `{ kind: 'char'; ch: UiChar }`, with `UiChar = '0'…'9' | '.' | 'back'` (exported from `src/input/index.ts`). `keyAction` can return `'char'` (Digit0–9, Numpad0–9, Period, Comma, NumpadDecimal, NumpadComma, Backspace) and the new `charFor(code)` maps a code to its `UiChar`; `InputManager.handleKey` sends char events on key-down, repeats included (a held Backspace keeps deleting). Every key that worked before maps to the same event as before; digits, `.`, `,` and Backspace are now claimed (`preventDefault`), which the app never used.
- `MenuScene.onUi` (`src/ui/menuScene.ts`, outside the Owns list but needed so every scene keeps compiling) now checks `kind === 'nav'` explicitly instead of treating "anything else" as nav, so the base class ignores `char`. Scenes that want typed digits override `onUi` (the pad, `WeightOverlay`, `StartWeightsScene`).
- `flow.numPad(data: NumPadData)` pushes `NumPadOverlay`. `NumPadData = { title, value, unit, min, snap, onDone, key? }`; `key` is an optional extra (a key already typed, for "typing a digit opens the pad pre-typed").
- New scene name for `window.__scene.name()`: `'NumPadOverlay'`. The list in `docs/tech-stack.md` → "Dev hooks" and its `UiEvent` key paragraph were not edited (not in Owns); worth adding there at merge.
- `StartWeightsScene` has a new item `n{k}` per row (the number between `m{k}` and `p{k}`), adjustable like `r{k}`.

## Notes
- Grid and floor: both places snap with `weightSnap(equipment, gear)` in `numPad.ts` = `roundWeight(n, equipment, stepFor(smallest), bar)`, the same grid and floor as the overlay's stepping and as `setTrackWeight` stores. On start weights this means a typed value lands on the plate grid (step 5 lb with 2.5 lb plates), while −/+ there still step 5 lb / 2.5 kg as before. `min` is the bar for barbell lifts and 0 otherwise, so "BAR IS …" only ever shows for barbells.
- Backspace as the first key (value still selected) clears the whole value, like deleting a selected field. `.` as the first key gives "0.". A lone leading 0 is replaced by the next digit. Typed 0 on a bodyweight lift is allowed (BW).
- Enter = OK: the pad opens with focus on OK, and every typed char moves focus back to OK, so typing then Enter is always OK. Arrow keys can still walk the grid and Enter/Space press the focused key. Space is also `confirm`, so it acts like Enter.
- The font has no ⌫ glyph; the backspace key is labelled ← (already in the ui font). The empty value's placeholder 0 is drawn in a grey band (STEEL ramp); the selected (fresh) value has a dark bar behind it.
- Tap outside: a press that starts and ends outside the panel closes the pad (`ui_back`); a press that starts inside never closes it.
- A Backspace (`char back`) on the focused weight value or a start-weights row does nothing; only digits and `.` open the pad pre-typed. On start weights, any part of a row (name, −, number, +) counts as the focused row for typing; Enter opens the pad from the name (`r{k}`) and the number (`n{k}`), while a tap on the name still only focuses.
- Opening the pad plays no extra sound (the tap's focus move already plays `ui_move`); keys `ui_move`, OK `ui_confirm`, cancel/Esc/outside `ui_back`.
- Verified headlessly only (`src/scenes/numPad.test.ts`: the pure model plus scene tests at h 400 and 520 driving taps, char events, confirm and pause through the real router). No browser was available, so the gallery section (`tools/sections/numpad.ts`) was type-checked and built but not looked at, and the pixel look of the pad (alignment of the unit beside the value, the note line, the selected bar) is unverified on screen. Real keyboard events through `bindDom` were not exercised in a browser either; `input.test.ts` covers the code → event mapping.
