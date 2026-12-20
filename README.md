# Barbell Badger

A barbell workout log with a coach who keeps score. It opens on today's workout: each lift is a row of circles, one per set, and you tap a circle when you finish the set. It knows the program you run, works out the weight for every set, and after each workout moves the weights on by that program's rules.

Your coach is Brick, a pixel-art badger in a red sweatband. He counts your streak, is openly impressed when it keeps going, and gently mocks you when you skip a workout. He never mocks how much you lift, only whether you showed up.

## Programs

| Program | Days a week | How it progresses |
|---|---|---|
| 5×5 Linear | 3 | Workout A (squat, bench, row) and B (squat, overhead press, deadlift). Every rep made adds 5 lb next time (10 lb on the deadlift); three misses in a row deload 10%. |
| Angry Bovine | 3 | Heavy, light and medium days with ramping sets. The top set climbs each week, and Friday's triple can set it higher; two failed weeks deload 10%. |
| 4-Week Wave | 4 | One main lift a day on a four-week wave of training-max percentages, the last set as many reps as possible. Each cycle the training max goes up 5 lb (upper body) or 10 lb (lower), or down 10% if a last set fell short. |
| 4-Week Wave + 5×10 | 4 | As the 4-week wave, plus five sets of ten of the same lift at 50% of the training max. |
| Custom | 1 to 6 | Your own days, built on the phone from a library of 43 lifts (barbell, dumbbell, bodyweight, machine, cable): sets, a fixed rep target or a range such as 3×8–12, and an increment. Ranges use double progression. |

Starting weights are asked for once, when you pick a program. Pounds by default, kilograms in settings, with the bar and the smallest plate adjustable. Tap a lift's weight in a workout to change it for today or from now on, with the plates to load on each side. Marking a set starts the rest clock; easy, hard and failed-set rests are set in settings.

## Nothing leaves the phone

No account, no sign-in, no subscription, no ads, no analytics and no network. Your log, program, weights, streak and settings live in the phone's local storage and nowhere else. After the first load the web version works offline. The privacy policy is `public/privacy.html`.

## Run it

Needs Node 22.12 or newer.

```
npm ci
npm run dev        # http://localhost:5173, also reachable from a phone on the same network
```

Other commands:

```
npm run build      # type-check and build to dist/ (with the icons, manifest and service worker)
npm run test       # unit tests and the lifter-bot balance checks (Vitest)
npm run lint       # eslint + prettier --check
npm run e2e        # Playwright smoke test
```

The service worker only runs in a production build (`npm run build`, then `npm run preview`), so offline use and installing to a home screen are tried there, not under `npm run dev`. Dev URL flags such as `?save=all`, `?save=lifting`, `?h=400` and `?mute` are listed in `docs/tech-stack.md`. Dev pages: `/tools/gallery.html` (the screens drawn with crafted saves, plus palettes, fonts and sprites) and `/tools/audio.html` (sound effects).

## Controls

Tap for everything; drag to scroll long lists. On a desktop, click and drag the same way, or use the arrows or WASD to move, Enter or Space to press, left and right to change a value, and Esc to go back.

## Project layout

`docs/design.md` (the app, its programs and numbers), `docs/tech-stack.md` (architecture, contracts, dev flags and hooks), `docs/art-direction.md`, `docs/balance.md` (the lifter bots' year of training on each program) and `docs/mobile.md` (PWA, Capacitor, store release). The progression engine is `src/lift`, the save `src/meta`, Brick `src/coach` and `src/content/brick.ts`, the screens `src/scenes`. The tickets that built it are in `tickets/`. The app's name and ids live in `game.config.json`; the store listing and its forms are in `store/listing.md`.

Pushing to `main` deploys the web build to GitHub Pages.
