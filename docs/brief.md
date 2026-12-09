# Barbell Badger

Slug: `barbell-badger` · Bundle id: `com.comedy302.barbellbadger` · Written: 2026-12-09

## The app in one paragraph

Barbell Badger is a barbell workout log with a coach who keeps score. It opens on today's workout, the way a strength app should: each lift is a row of circles, one per set, and you tap a circle when you finish the set. It knows the program you run, works out the weight for every set, and after each workout moves the weights on by that program's rules. Your coach is Brick, a stocky pixel-art badger in a sweatband who lives on the home screen. Brick counts your streak, is openly impressed when it keeps going, and gently mocks you when you skip a workout. There is no account, no sign-in, no subscription and no network: everything is kept on the phone.

## The user's description

> We have another repo, a game factory. I want to use game factory to make a workout tracker. We should be able to record which exercises we are performing and how many sets and reps. My existing program is stronglifts 5x5 and I used to use the stronglifts app until it started asking me to log in and pay. I'd like to enjoy the same sort of UI but I'd like to be able to encode progressions other than the linear so we can run madcow or 5/3/1 and specify other exercise routines and rep ranges. I like the general structure we used for book smart blackjack and spotter school with the pixel art mascot who talks to us. We should gently mock the user when he misses a workout or be impressed when the streak continues.

The user also shared a picture of the familiar 5x5 layout: Workout A is squat, bench press and barbell row at 5×5; Workout B is squat, overhead press at 5×5 and deadlift at 1×5; each set is a red circle with its reps in it.

## The core mechanic

**Tap the set you just did.** The workout screen is a list of lifts. Each row shows the lift's name, the working weight and one circle per set. Tap an empty circle and it fills with the target reps. Tap it again and it counts down a rep (a set of 5 you only got 4 of), down to 0 and then back to empty. A set marked "+" (an AMRAP set, as many reps as possible) counts up instead. Marking a set starts the rest clock at the bottom of the screen: 1:30 after an easy set, 3:00 after a hard one, 5:00 after a failed one, with a chime when it is up (my call, the usual 5x5 rest guidance).

Tap the weight to change it for today, with a plate breakdown for each side of the bar. When every lift is done, FINISH saves the workout, runs the progression and shows what changes next time ("SQUAT 185 → 190").

## Programs and progressions

A program is data, not code: a rotation of workout days, each a list of lift slots, and each slot names a **track** (the lift's running weight state, shared by every slot that uses it) and a **scheme**. Four schemes cover the user's programs and most others:

1. **Straight sets with linear progress.** N sets of R reps at one weight. All reps done: add the increment next time (5 lb, 10 lb on the deadlift, half that in kg). Miss reps three workouts running: deload by 10%. This is the A/B 5×5.
2. **Ramping sets with weekly progress (Madcow 5×5).** Sets climb in steps of 12.5% of the week's top set. Monday ramps five sets of 5 to the top set; Wednesday is light (squat ramps to Monday's third set, then repeats it; press and deadlift ramp to their own tops); Friday repeats Monday's first four sets, hits a triple 2.5% above Monday's top, then a back-off set of 8 at the third set's weight. Completing Friday's triple sets next Monday's top to it. Two failed weeks running deload 10%.
3. **Training-max waves (5/3/1).** Each main lift keeps a training max. Four weeks: 65/75/85% for 5/5/5+, 70/80/90% for 3/3/3+, 75/85/95% for 5/3/1+, and a deload at 40/50/60% for 5. The last set is AMRAP. After week four the training max goes up 5 lb on upper-body lifts and 10 lb on lower; if any AMRAP set in the cycle fell short of its minimum, it drops 10% instead. The week is counted per lift, so a skipped day never knocks a lift off its wave.
4. **Rep ranges with double progression.** N sets of a range, say 3×8–12. When every set reaches the top of the range, the weight goes up and the target goes back to the bottom. This covers assistance work and custom routines.

Built-in programs (my call on the list): **5×5 A/B** (the user's program), **Madcow 5×5**, **5/3/1** (four days a week, with optional 5×10 accessory sets) and **Custom**. Custom routines are built on the phone: add days, pick lifts from a library of about 40 common exercises (barbell, dumbbell, bodyweight), and give each one sets, a rep target or range, and an increment.

Starting weights are asked for once, when a program is chosen: one number per track (for 5/3/1, the user's one-rep max or training max). Units are pounds by default, kilograms in settings, with the bar weight and smallest plate pair adjustable.

## Brick, the coach

Brick is a badger in a red sweatband, about 36 px tall, drawn in code like Mirage and the dealer before him. Poses: idle (breathing, blinking), talk, flex (impressed), smug (unimpressed, arms crossed) and sleep (shown when the user has been away a long time). He talks in a typed-out speech bubble, upper case, short, dry and fond. He is never cruel and never mocks the user's strength, only their attendance.

When he talks:

- **Home screen, on time**: a greeting that names the day's workout.
- **Home screen, late**: gentle mockery scaled by days overdue ("FOUR DAYS. THE BAR MISSED YOU. I DIDN'T."). After two weeks he is asleep until a workout is logged.
- **Streak milestones** (3, 5, 10, 15, 20, 30, 50, 75, 100 workouts): openly impressed lines and the flex pose.
- **During a workout**: a line on a failed set, a line on a new top weight, and a nudge when a rest runs past five minutes.
- **After a workout**: a verdict line, the streak, and the weight changes.

**The streak** counts workouts in a row with no missed day between them. A gap is a miss when it is longer than the program allows: three days for a three- or four-day program, five for a two-day one (my call; Monday to Friday is fine on 5×5, Monday to the following Tuesday is not).

About 80 lines in all, chosen without repeats until the pool runs out, as Mirage does.

## Screens

1. **Home**: Brick and his bubble, the streak, the next workout's name and its lifts with weights, and START. Below: HISTORY, PROGRAM, SETTINGS.
2. **Workout**: the lift rows, scrollable when a day has more than four lifts, the rest clock and FINISH. Leaving mid-workout keeps it; it resumes from home.
3. **Weight**: an overlay with −/+ by the smallest step, the plate breakdown per side, and a choice of "today only" or "from now on".
4. **Results**: Brick's verdict, the streak and the next weights.
5. **History**: past workouts newest first, each with its date, day, and lifts as "5×5 185"; tap for the whole workout. A best-weight list per lift sits at the top.
6. **Program**: the current program, a switch to another (with starting weights), and the custom editor.
7. **Settings**: units, bar weight, rest times, sound, haptics.

## What carries over from the sibling apps

The same scaffold and recipe as Book Smart Blackjack and Spotter School: Canvas 2D at 240 px wide, portrait, one thumb, the thin 8 px UI font, art and sound made in code, the save in local storage behind the platform layer, Capacitor shells for the stores later. Brick's bubble and line picking are ported from Spotter School's Mirage. There is no world simulation to speak of: the "sim" is the progression engine, which is pure and fully tested, and the bots are scripted lifters that run a program for a simulated year (always succeed, fail every third set, skip weeks) to check progressions, deloads and the streak.

## First release, and what waits

In the first release: everything above. Waiting for later (my call): a weight chart per lift, warm-up set suggestions, export and import of the log, and native shells and store listings, which follow the factory's stage 7 when the user says so.

## Showpiece moments

- Brick flexing as a 20-workout streak ticks over, with the bubble typing out his praise.
- A row of five red circles filling one by one with the rest clock running underneath.
- Brick asleep on the home screen after two weeks away, waking with a line when START is pressed.

## Calls I made

- The name Barbell Badger and the mascot, Brick (no clash I know of; easy to change before the stores).
- The program names in the app describe the programs rather than borrowing a brand: "5×5 A/B", "Madcow 5×5", "5/3/1". The user can rename later.
- Rest times, deload rules, streak gap, Madcow's percentages and the 5/3/1 increments, all as above.
- Pounds by default with a 45 lb bar and 2.5 lb as the smallest plate.
- First release is web only, like Spotter School at this stage.
