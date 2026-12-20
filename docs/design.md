# Design: Barbell Badger

Barbell Badger is a barbell workout log with a coach who keeps score, for phones first and developed in the browser. It opens on today's workout: each lift is a row of circles, one per set, and you tap a circle when you finish the set. It knows the program you run, works out every set's weight, and after each workout moves the weights on by that program's rules. Brick, a pixel-art badger in a red sweatband, lives on the home screen, counts the streak, is openly impressed when it keeps going, and gently mocks missed workouts. No account, no network: everything is kept on the phone.

Inspirations: the workout screen common to 5×5 logging apps (a row of red circles per lift, tap to count reps, a rest timer underneath); Spotter School's Mirage (a mascot who talks in a typed bubble, lines that don't repeat); Book Smart Blackjack's menus and overlays (the same scaffold and UI kit).

**Design pillars**
1. **One thumb, one tap per set.** The only thing done mid-set is tapping a circle. Weights, plates and history are a tap away and never in the way.
2. **Programs are data.** A program is days of slots, each slot a track, a scheme and a rule (`src/lift/types.ts`). A new program needs no new code.
3. **Brick mocks attendance, never strength.** Dry and fond. Missed reps get sympathy; missed days get teased.
4. **Nothing leaves the phone.** No sign-in, no network, no analytics. A workout in progress survives the app being closed.

Anything marked *(built)* is on `main` after T00 and tested; the tickets build the screens on top of it.

---

## Controls

| Platform | Input | Behavior |
|---|---|---|
| Mobile | Tap | Every action. Tap targets are at least 44 CSS px (`setMinHitSize`). |
| Mobile | Vertical drag | Scrolls long lists (workout, history, program list, custom editor, lift picker) through `Scroller` in `src/scenes/common.ts`. A drag of more than 6 px cancels the press it started on. |
| Desktop | Mouse | Click = tap; hover moves focus; drag scrolls. |
| Desktop | Arrows / WASD, Enter / Space | Move focus, activate. Left/right on an adjustable row changes its value. |
| Desktop | Esc | Back: closes an overlay, or does what the screen's back arrow does. |

There is no pause: nothing runs against the user. The rest clock is wall-clock time (`Date.now()`), so it keeps counting while the app is in the background.

## The session

1. Open the app: the home screen, Brick's line for the user's attendance, and the next workout.
2. START: the workout screen. Tap circles as sets are done; the rest clock runs between them.
3. FINISH: the workout is logged, the program moves on, and the results screen shows Brick's verdict, the streak and what changes next time.
4. HOME. A session is 45 to 75 minutes of lifting and under a minute of screen time.

Leaving mid-workout keeps it (`progress.workout`); home then offers RESUME and DISCARD.

## The progression engine *(built: `src/lift`, 35 tests)*

### Model

| Term | Meaning |
|---|---|
| Program | `{ id, name, blurb, perWeek, tracks, days }`. Days rotate in order. |
| Track | A lift's running state, shared by every slot that names it: `{ id, lift, inc (lb), basis, start (lb) }`. `basis` says what the stored weight means: `work` (the working weight), `top` (the week's top set, Angry Bovine), `tm` (the training max, the 4-week wave). |
| TrackState | `{ weight, fails, count, short }`, kept per track in the save. |
| Slot | `{ track, lift, scheme, rule }`: one lift on one day. |
| Scheme | How the sets come from the track weight: `straight { sets, reps, amrap? }`, `range { sets, min, max }`, `ramp { sets: PctSet[] }`, `wave { weeks: PctSet[][] }`, `percent { sets, reps, pct }`. |
| Rule | What the slot does to the track afterwards: `linear { failLimit, deload }`, `double`, `advance { failLimit, deload }`, `cycle { deload }`, `none`. |
| WorkSet | `{ weight, reps, max?, amrap?, done }`. `done` is −1 until marked, then the reps done. |

A set is **made** when `done >= reps` (for a range, `reps` is the bottom). A slot is **made** when every set is made and **touched** when any set is marked. An untouched slot leaves its track alone (change kind `skip`).

### Rules

| Rule | After the slot |
|---|---|
| `linear` | Made: weight + inc, fails = 0. Not made: fails + 1; at `failLimit` (3) the weight drops by `deload` (10%), rounded, and fails = 0. |
| `double` | Every set at the top of the range: weight + inc. Otherwise the weight stays and the user adds reps. |
| `advance` | ANGRY BOVINE. Made: the next top set is the heavier of (the heaviest set done, rounded) and (top + inc). Not made: fails + 1; at 2, deload 10%. |
| `cycle` | 4-WEEK WAVE. `count` + 1 each time; an AMRAP set below its minimum sets `short`. When `count` reaches a multiple of the wave length (4): TM + inc, or TM − 10% if `short`; then `short` = false. The week is `count mod 4` per track, so a skipped day never knocks a lift off its wave. |
| `none` | Nothing (light days, 5×10 at 50%). Reports no change. |

Increments are stored in pounds; in kilograms the engine uses half (`incIn`). Weights round to `2 × smallest` (5 lb with 2.5 lb plates, 2.5 kg with 1.25 kg); a barbell never goes under the bar; ties round down.

### Built-in programs *(built: `src/lift/programs.ts`)*

| Id | Name | Per week | Days | Starts (lb) |
|---|---|---|---|---|
| `5x5` | 5×5 LINEAR | 3 | WORKOUT A: squat, bench, row 5×5. WORKOUT B: squat, OHP 5×5, deadlift 1×5. `linear`, inc 5 (deadlift 10). | squat 45, bench 45, row 65, OHP 45, deadlift 95 |
| `madcow` | ANGRY BOVINE | 3 | HEAVY DAY: squat, bench, row ramp 50/62.5/75/87.5/100% ×5. LIGHT DAY: squat 50/62.5/75/75% ×5 (`none`); OHP and deadlift ramp 62.5–100% ×5 to their own tops. MEDIUM DAY: squat, bench, row 50–87.5% ×5, a triple at 102.5%, a back-off 8 at 75%. `advance`, inc 5. | tops: squat 135, bench 115, row 115, OHP 75, deadlift 185 |
| `531` | 4-WEEK WAVE | 4 | PRESS / DEADLIFT / BENCH / SQUAT DAY, one main lift each on the wave 65/75/85% 5, 5, 5+, 70/80/90% 3, 3, 3+, 75/85/95% 5, 3, 1+, 40/50/60% ×5. `cycle`, inc 5 upper, 10 lower. | TMs: OHP 85, deadlift 225, bench 135, squat 185 |
| `531bbb` | 4-WEEK WAVE + 5×10 | 4 | As the 4-week wave, plus 5×10 of the same lift at 50% of the TM (`percent`, `none`). | as 4-WEEK WAVE |
| `custom` | CUSTOM | 1–6 (user) | The user's own (below). | barbell 45, dumbbell 20, machine and cable 50, bodyweight 0 |

### Custom routines *(built: `src/lift/custom.ts`)*

Up to 7 days (`DAY A`..`DAY G`), 8 slots a day, 1–10 sets, reps 1–50, a fixed target (`linear`) or a range (`double`), and an increment in pounds (0, 1.25, 2.5, 5, 10, 20). Every slot of the same lift shares one track. The library is 43 lifts (`src/lift/library.ts`): barbell, dumbbell, bodyweight, machine and cable.

### Tapping and resting *(built: `src/lift/workout.ts`, `engine.ts`)*

`tapSet(set)` gives the next `done`: a fixed set goes empty → reps → reps−1 → … → 0 → empty; a range set the same from the top of its range; an AMRAP set empty → reps → reps+1 → … → reps+15 → 0 → 1 → … → reps−1 → empty.

`restFor(set, { easy, hard, fail })`: short → fail (300 s default); an AMRAP set, a range set at its top, or a set of 3 reps or fewer → hard (180 s); any other made set → easy (90 s).

## Attendance and the streak *(built: `src/lift/streak.ts`)*

- `dayNumber()` is the local calendar day.
- The **allowed gap** between workouts: 2 days at 5+ a week, 3 at 3–4, 5 at 2, 8 at 1.
- **Streak**: workouts in a row with no gap over the allowed one, up to the latest; 0 once today is past the gap since the last workout. Two workouts on one day both count.
- **Overdue**: days past the allowed gap since the last workout. `lost` is the streak that ended.
- **Milestones**: 3, 5, 10, 15, 20, 30, 40, 50, 75, 100, 150, 200, 250, 300, 365, 500, then every 100. Brick cheers each once (`progress.cheered`).

## Brick *(built: sprites `src/art/brick.sprites.ts`, lines `src/content/brick.ts`, view `src/coach/`)*

Sprites, all 36×36 with a bottom anchor, drawn at 2× on home and results and 1× in the workout footer: `brick_idle` (2 frames, breathing), `brick_blink`, `brick_talk` (2), `brick_flex` (2), `brick_smug`, `brick_sleep` (2, with Zs), and `brick_face` (24×24, for the icon).

`Brick` (`src/coach/brick.ts`) is owned by a scene and runs on its clock (`update(dt)`). `say(mood, vars, pose?, poseFor = 2.5 s)` picks a line (never the same one twice running for a mood), types it at 40 chars/s while the talk frames play, and holds `pose` for `poseFor`. `base` is the resting pose. `draw(r, x, y, scale)` puts his feet on (x, y). `drawBubble(r, x, y, w, h, side, tail)` draws the bubble with its tail on the left edge (`'left'`, `tail` px below the top) or the bottom edge. Lines wrap at 26 characters to at most 3 rows; a bubble needs 10 px per row plus 12, so 42 px for three rows, and about 146 px of width.

### What he says

| Where | Mood | When | Pose |
|---|---|---|---|
| Home | `first` | No workout logged yet | idle |
| Home | `today` | Already trained today | idle |
| Home | `greet` | On time, streak 0–1 (`{day}`) | idle |
| Home | `streak` | On time, streak ≥ 2 (`{n}` streak, `{day}`) | flex at ≥ 5, else idle |
| Home | `late` | 1–2 days overdue (`{n}` overdue) | smug |
| Home | `later` | 3–6 overdue (`{n}` days since) | smug |
| Home | `latest` | 7–13 overdue (`{n}` days since) | smug |
| Home | `asleep` | 14+ overdue (`{n}` days since); the bubble is dimmed | sleep |
| Home | same mood | Tapping Brick: another line | |
| Workout | `wake` | Opening a fresh workout 14+ days overdue | idle |
| Workout | `start` | Opening any other fresh workout (`{day}`) | idle |
| Workout | `setMade` | A set goes from empty to made | |
| Workout | `setMissed` | A set goes from made to short | smug for 1.5 s |
| Workout | `amrap` | An AMRAP set reaches 2+ reps over its target (`{n}` reps), once per set | flex for 2 s |
| Workout | `restLong` | The rest clock passes its target by 120 s, once per rest | |
| Results | `milestone` | The workout reached an uncheered milestone (`{n}`) | flex |
| Results | `comeback` | The streak was 0 after a miss before this workout | idle |
| Results | `finishMade` | Every set made | flex for 3 s |
| Results | `finishMissed` | Any set short | idle |
| Results | `finishPartial` | Any set left empty and none short | smug |
| Results | `deload` | 2 s after the verdict has typed, if any change went down (`{lift}`) | |

`homeMood(attendance)` (`src/coach/mood.ts`) picks the home mood, `{n}` and pose *(built, tested)*.

## Screens

The buffer is 240 wide and 400–520 tall (`r.height`); every number below is buffer px. Every screen extends `MenuScene` and changes scene only through `flow` and `later()` (`src/scenes/flow.ts`, *(built)*). Shared pieces in `src/scenes/common.ts` *(built)*: `HEADER_H` 30, `drawHeader(r, title, back?)`, `backItem()` (id `back`, 2,4 30×22), `weightLabel` ("185", "BW" at 0), `weightWithUnit` ("185 LB", "BODYWEIGHT"), `clock(sec)` ("1:05"), `Scroller`. `ConfirmOverlay` *(built)* asks every yes/no question with focus on the safe answer. Text is upper case.

### Home (`HomeScene`, T01)

- Title "BARBELL BADGER": `drawBigText` scale 1, gold bands, y 8, centered. No back arrow; Esc does nothing, and Android's Back puts the app in the background (`platform.leave`).
- Brick at 2×, feet at (44, 118). Tapping him (item `brick`, 8,46 72×72) says another line of the same mood.
- Bubble at (86, 40), 146×42, tail on the left 20 px down. The home line is said on enter.
- Streak band at y 126: on the left "STREAK" (dim) over the streak at scale 3, gold; on the right "WORKOUTS" (dim) over the total at scale 2, cyan. When the streak is 0 after a miss, a dim line under it: "LAST STREAK {lost}".
- Next-workout panel at y 176: `drawPanel` x 8, w 224, height 34 + 14 per lift. Top row: `←` (item `prevDay`, 12,y+6 26×22), the day's name centered, `→` (`nextDay`, 202,y+6). The arrows step `progress.nextDay` (`setNextDay`) and are hidden while a workout is in progress. One line per lift at 14 px: the name on the left (`liftName`, ITEM color), the summary on the right (`summarize(sets)`: "5×5 185", "3 SETS TO 205"; "BW" in place of 0).
- START (`start`): x 40, panel bottom + 10, 160×30. Opens the workout (`openWorkout`, `flow.workout()`). With a workout in progress it reads RESUME, the panel shows that workout's day with "{done}/{total} SETS" under the title, and DISCARD (`discard`, pink, 70, START bottom + 6, 100×22) asks "DISCARD?" / "THE SETS YOU MARKED ARE LOST." / DISCARD / KEEP IT, then `saveWorkout(null)`.
- No program yet: the panel says "NO PROGRAM YET" and "PICK ONE TO START.", and START reads PICK A PROGRAM (→ `flow.programs()`).
- Bottom row at y = height − 32: HISTORY (`history`, x 6), PROGRAM (`programs`, x 84), SETTINGS (`settings`, x 162), each 72×24.
- If the panel would overlap START at 400 px (more than 6 lifts), lines past the fifth collapse into "+{n} MORE".

### Workout (`WorkoutScene`, T02)

- Header: the day's name; back arrow → `flow.home()` (the workout is kept). Elapsed time since `started` at the header's right, small font, dim.
- The list scrolls between y 30 and the footer (height − 76). Each lift is a block:
  - Line 1 (12 px): the lift name (ITEM) on the left; on the right a weight button (item `w{i}`, 76×18): `weightWithUnit(heaviest set)` and "▶", opens `flow.weight({ lift: i })`.
  - Line 2 (9 px): the scheme, small font, dim: "5×5", "3×8-12", "WEEK 3: 5, 3, 1+", "WEEK 4: DELOAD", "RAMP 5×5", "5×10 AT 50%". Neither font has "@", so a percent scheme reads "AT" (T02). A ramp whose reps differ lists runs of equal reps: Angry Bovine's medium day reads "RAMP 4×5, 1×3, 1×8".
  - The circles, items `s{i}_{j}`: diameter `d = min(30, floor((224 − 4(n − 1)) / n))`, 4 px apart, from x 8. When the lift's sets differ in weight, each circle has its weight under it in the small font.
  - Block height: 21 + d + (weights shown ? 10 : 0) + 10.
- Circle states (colors in the art direction): **empty**: a 2 px ring with the target dim inside ("5", "12", "5+"); **made**: filled red with the reps in white; **short**: filled dark red with the reps in pink; focused: a 1 px white ring outside.
- Tapping a circle sets `done = tapSet(set)`, saves the workout (`saveWorkout`) and gives a light haptic, like a phone keyboard's, when the set is now made or short and haptics are on. No sound. Any tap that leaves the set marked restarts the rest clock: `restFrom = Date.now()`, `restFor = restFor(set, settings)`. Emptying the only marked set stops it (`restFrom = 0`).
- Footer: Brick at 1×, feet at (22, height − 40); bubble at (44, height − 76), 190×32, tail left 18 px down (lines longer than two rows show their first two). Under it at y height − 34: the rest clock on the left, `clock(elapsed)` at scale 2 (white while counting, mint once the target is reached, hidden with no clock), with a 4 px bar under it filling toward `restFor` (VOID.indigo track, CYAN fill, MINT when full); FINISH (`finish`, 160, height − 34, 72×26) on the right.
- When the clock reaches its target: `rest_done` once and a medium haptic. At target + 120 s: `restLong` once.
- FINISH with every set marked: `completeWorkout(isMilestone)`, then `flow.results(finished)`. With some empty: "FINISH?" / "{n} SETS NOT MARKED." / "THEY COUNT AS SKIPPED." / FINISH / KEEP GOING. With none marked: "FINISH?" / "NOTHING MARKED." / "LOG IT AS SKIPPED?" / FINISH / KEEP GOING (showing up still counts for the streak).
- On enter, when no set is marked yet, Brick says `wake` if the user is 14+ days overdue, otherwise `start`.
- Keyboard: focus moves between circles and weight buttons; the list scrolls to keep the focused item in view (`Scroller.reveal`).

### Weight (`WeightOverlay`, T03)

An overlay over the workout for `lift` (data `{ lift }`, index into `workout.lifts`). Panel x 12, w 216, centered vertically.

- Title: the lift's name. Under it the basis: "WORK WEIGHT", "TOP SET" or "TRAINING MAX" (any bodyweight lift: "ADDED WEIGHT").
- The value at `drawBigText` scale 3 with the unit beside it (scale 1). It starts at the track's stored weight.
- Four buttons, 44×24, in a row: −big, −step, +step, +big (`minus10`, `minus`, `plus`, `plus10`); step = `stepFor(smallest)`, big = 10 lb or 5 kg. The value never goes under 0, or under the bar for a barbell lift.
- Plates (barbell lifts only), under a "PLATES PER SIDE" caption: for each distinct set weight of the lift as it would be prescribed from the edited value, lightest first, one line "185: 45 25" (`platesPerSide`: 185 lb on a 45 lb bar is 70 a side), up to 6, then "+{n} MORE"; three or more of one plate are counted ("495: 45×5"); a remainder plates can't make reads "+1.25 OFF" in pink (per side). A weight under the bar reads "EMPTY BAR".
- TODAY ONLY (`today`): re-prescribes the workout's sets for every lift on the track from the value (`withTrackWeight` with a temporary state), without storing it. FROM NOW ON (`always`): `setTrackWeight(track, value)`, then re-prescribes the same way. CANCEL (`cancel`). Marks stay on their sets.

### Typing a weight (`NumPadOverlay`, T11)

A tap on the weight overlay's value, or on the number of a start-weights row (`n{k}`; a tap on the lift's name still only focuses the row), opens a number pad over the screen (`flow.numPad({ title, value, unit, min, snap, onDone })`); Enter on the value or a focused row opens it too, and typing a digit there opens it with that digit typed. The panel (x 12, w 216, centred) shows the lift's name, the value at scale 3 in gold with the unit, then keys 60×28 in a 3×4 grid (`1 2 3 / 4 5 6 / 7 8 9 / . 0 ←`, ids `k1`…`k9`, `k0`, `kdot`, `kback`), then OK and CANCEL. It opens on the current value, selected: the first key replaces it, ← after that deletes one character. Up to 4 digits before the point and 1 after; empty shows a dim 0 and OK does nothing. A dim line under the value says what will be used when it differs from what was typed: "ROUNDS TO 135" (a pair of the smallest plate, the grid −/+ keep) or "BAR IS 45" (under the bar on a barbell). OK hands back the snapped weight; the screen underneath still commits it (TODAY ONLY / FROM NOW ON, START / SAVE). CANCEL, Esc and a tap outside the panel change nothing. Keyboard: digits (top row and numpad), `.` or `,`, Backspace, Enter (OK: typing moves focus to OK) and Esc.

### Results (`ResultsScene`, T04)

Data: `Finished { entry, before, after, milestone, started }`.

- Header "DONE!" scale 2, no back arrow; Esc goes home.
- Brick at 2×, feet at (48, 134); bubble at (90, 46), 142×42. The mood per the table above; `cheer` plays on a milestone or a clean workout.
- Streak: "STREAK" (dim) and the number at scale 3, gold, counting up from `before.streak` to `after.streak` over 0.8 s (`countUp`). A milestone adds "NEW MILESTONE!" in pink under it, blinking at 2 Hz.
- "NEXT TIME" (dim), then one line per change at 12 px: the lift name on the left, `from → to` and the unit on the right; up in mint, same dim, down pink, skip "SKIPPED" dim. A track that appears twice is listed once, with its last change.
- "TIME 47:12" (dim): `clock((entry.at − started) / 1000)`, from `Finished.started`.
- HOME (`home`): x 40, height − 44, 160×28.

### History (`HistoryScene`, `EntryOverlay`; written before the ticket process, reviewed in T09)

- `HistoryScene`: header "HISTORY", back → home. Newest first, rows 224×30, 4 px apart, from y 36, scrolling with `Scroller`: the date ("DEC 9", gold), the day's name (ITEM), and on the right a mark: "+" mint when every set was made, "×" pink when any came up short, "-" dim when sets were left empty (`setsOutcome`, as on results). Under them, small and dim, the lifts, as many as fit and a count of the rest ("SQUAT, BENCH PRESS +6"). With no workouts: "NO WORKOUTS YET." / "FINISH ONE AND IT" / "SHOWS UP HERE.". Only the rows in view are drawn (the log holds up to 2000).
- `EntryOverlay` (data `{ at }`): a panel x 8, w 224, centred. The day's name (scale 2, or 1 when it won't fit), the date and time dim ("DEC 9 2026  18:05"), then the body: each lift's name (ITEM) and its sets in the small font, "185×5" (white when made, pink when short, "185×-" dim when empty; "BW" for 0), wrapped to the panel; then "NEXT TIME" (dim) and one line per change as on results ("SQUAT" left, "185 → 190 LB" right, mint up, pink down, dim same or "SKIPPED"). The body scrolls by drag, or up/down on a keyboard, when it doesn't fit. CLOSE and DELETE side by side under it; DELETE asks "DELETE?" / "THIS WORKOUT LEAVES THE LOG." / "WEIGHTS STAY WHERE THEY ARE." / DELETE / KEEP IT, then removes it from the log without undoing its weight changes.

### Program (`ProgramScene`, `StartWeightsScene`, T05)

- `ProgramScene`: header "PROGRAM", back → home. A card per program in `BUILT_IN`, then CUSTOM: name (ITEM), blurb (two lines, dim), "{perWeek}× A WEEK" right-aligned, and "CURRENT" in gold on the current one. Cards 216×48, 6 px apart, from y 36, scrolling with `Scroller`. A built-in → `flow.startWeights({ program })`. CUSTOM → `flow.custom()`. Under the cards, when a program is current: CHANGE WEIGHTS (`weights`) → `flow.startWeights({ program: current })`.
- `StartWeightsScene` (data `{ program }`): header "START WEIGHTS", back → `flow.programs()`. A two-line note under the header by basis: `work` "YOUR WORKING WEIGHT" / "FOR EACH LIFT."; `top` "YOUR HEAVIEST SET OF 5" / "FOR EACH LIFT."; `tm` "TRAINING MAX: ABOUT 90%" / "OF YOUR ONE-REP MAX.". One row per track, 26 px apart, scrolling: the lift name, then `−` (`m{k}`), the value, `+` (`p{k}`); the row itself (`r{k}`) is adjustable with left/right. Values start at the stored track states when this is the current program, otherwise the program's starts in the user's unit (`startStates(program, gear())`). A press steps 5 lb or 2.5 kg, never under 0 (or the bar for barbells). START: `chooseProgram(id, weights)`, then `flow.home()`. With a workout in progress it asks first: "SWITCH?" / "THE WORKOUT IN PROGRESS" / "IS DROPPED. HISTORY STAYS." / SWITCH / CANCEL. SAVE on the current program (T05) changes only the weights that changed (`setTrackWeight`): the day rotation, fail counts, the 4-week wave week and the workout in progress stay, that workout's sets on a changed track are prescribed again with their marks kept, and it never asks SWITCH?.

### Custom editor (`CustomScene`, `LiftPickerOverlay`, `SlotOverlay`; written before the ticket process, reviewed in T09)

- `CustomScene`: header "CUSTOM", back → the program list (with unsaved changes it asks "DISCARD?" / "YOUR CHANGES ARE NOT SAVED." / DISCARD / KEEP EDITING). It edits a copy; nothing is saved until SAVE. Rows 22 px tall, scrolling: WORKOUTS A WEEK (1–6, left/right or tap to step), then each day: its name in gold with "×" to remove it (when there is more than one day; asks "REMOVE DAY?"), a row per lift ("SQUAT" … "3×5") that opens the slot editor, and "+ ADD LIFT" (up to 8) that opens the lift picker; then "+ ADD DAY" (up to 7) and SAVE. SAVE with a day that has no lifts shows "EVERY DAY NEEDS A LIFT." for 2.5 s. SAVE goes to start weights when custom is not yet the program, else home; on the program being run it reads SAVED until something changes. Saving changes to the program being run drops its workout in progress (`updateCustom`), so it asks first: "SAVE?" / "THE WORKOUT IN PROGRESS" / "IS DROPPED. HISTORY STAYS." / SAVE / CANCEL.
- `LiftPickerOverlay` (data `{ onPick }`): "PICK A LIFT", the library grouped BARBELL, DUMBBELL, BODYWEIGHT, MACHINE, CABLE, scrolling, and CANCEL. A tap picks and closes.
- `SlotOverlay` (data `{ slot, onSave, onRemove }`): the lift's name and its scheme ("3×8-12"), then SETS (1–10), REPS MIN (1–50), REPS MAX (SAME, or up to 50, never under MIN) and INCREMENT (NONE, 1.25, 2.5, 5, 10, 20 lb; half in kg), each with − and + beside it and left/right on the row (a tap on the row only focuses it, as on start weights). Two dim lines say the rule: a fixed target adds weight every time all sets are made; a range adds reps until every set hits the top, then weight. SAVE, REMOVE (asks "REMOVE?"), CANCEL.

### Settings (`SettingsOverlay`, T06)

Rows 26 px apart in a panel; each change saves at once:

| Row | Values | Writes |
|---|---|---|
| UNITS | LB / KG | `setUnit` (converts every weight) |
| BAR | lb 45, 35, 33, 25, 15; kg 20, 15, 10 | `settings.bar` |
| SMALLEST PLATE | lb 1.25, 2.5, 5; kg 0.5, 1.25, 2.5 | `settings.smallest` |
| EASY REST | 30–300 s, 15 s steps, shown with `clock` | `restEasy` |
| HARD REST | 30–600 s, 15 s steps | `restHard` |
| FAILED REST | 30–600 s, 15 s steps | `restFail` |
| MUSIC | 5 pips (default 0) | `musicVolume` |
| SFX | 5 pips | `sfxVolume` |
| HAPTICS | ON / OFF | `haptics` |
| PRIVACY POLICY | opens `PRIVACY_URL` | |
| RESET PROGRESS | "ERASE?" / "YOUR LOG, PROGRAM AND WEIGHTS." / "SETTINGS STAY." / ERASE / KEEP IT | `resetSave`, settings kept |
| DONE | | |

No stick row. When the panel is taller than the screen, its rows scroll.

## The save *(built: `src/meta`)*

`SaveData { version, settings, progress, stats }`. `progress`: `program`, `nextDay`, `tracks`, `custom`, `workout`, `history` (oldest first, at most 2000), `cheered`; `stats.workouts`. Every field is normalized on load. RESET PROGRESS erases progress and stats and keeps settings. API: `gear`, `programById`, `currentProgram`, `chooseProgram`, `updateCustom`, `setNextDay`, `trackStates`, `setTrackWeight`, `openWorkout`, `saveWorkout`, `attendanceNow`, `completeWorkout`, `deleteEntry`, `setUnit`, plus the scaffold's `getSave`, `getSettings`, `updateSettings`, `resetSave`, `flushSave`. The save is flushed when the app goes to the background.

## Flow *(built: `src/scenes/flow.ts`)*

```
Boot → Home ─ START/RESUME → Workout ─ FINISH → Results → Home
        │                      └ weight button → WeightOverlay
        ├ HISTORY → History ─ row → EntryOverlay (DELETE → Confirm)
        ├ PROGRAM → Program ─ built-in → StartWeights → Home
        │                   └ CUSTOM → Custom (LiftPicker, Slot) → StartWeights or Home
        └ SETTINGS → SettingsOverlay (RESET → Confirm)
```

## Audio

No music by default (`musicVolume` 0; the scaffold's `theme` song stays). Sound effects (`src/audio/presets.ts`, *(built)*):

| Id | When |
|---|---|
| `rest_done` | The rest clock reaches its target |
| `cheer` | A clean workout or a streak milestone on results |

Menus and set taps make no sound: every tap and menu move gives a light haptic (`buzz()` in `src/ui/menuScene.ts`), like a phone keyboard's, when haptics are on. On iOS web, where there is no `navigator.vibrate`, `WebHaptics` toggles a hidden `<input switch>` for the system tick (iOS 18 and later).

## Dev moments

`?save=` crafted saves *(built: `src/ui/debugSaves.ts`)*: `fresh` (a new user), `all` (5×5, 30 workouts every other day up to yesterday, streak 30), `late` (the same, last workout 9 days ago: Brick smug), `asleep` (20 days: Brick asleep), `lifting` (a workout in progress, two sets marked, rest clock at 0:40). Store screenshots: home on `all`, the workout on `lifting`, results after finishing it with every set marked, history on `all`, home on `asleep` (`tools/release/screenshots.mjs`).

## Balance

The lifter bots (T08) run each built-in program for 52 weeks and record what the engine does. Targets:

- A lifter who makes every rep on 5×5 adds 5 lb to the squat every workout: 45 + 5 × (squat sessions − 1).
- A lifter whose true 5-rep max grows 0.5% a week stalls, deloads 10% after 3 misses, and stays within 15% of that true max all year.
- On the 4-week wave the squat TM rises 10 lb per 4-week cycle for a lifter who always beats the AMRAP minimum: 13 cycles, +130 lb a year.
- On Angry Bovine a lifter who makes everything raises every top set every week by at least the increment.
- A lifter who skips one week in four has the streak reset at every skip and never deloads for it.

## Out of scope for the first release

Weight charts, warm-up sets, a plate calculator outside a workout, export and import, reminders, cloud backup, native shells and store listings (stage 7, when the user says so), ads.
