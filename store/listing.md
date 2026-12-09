# Store listing: Barbell Badger

> **Draft for a later store release. Nothing has been submitted.** Copy for App Store Connect and the Play Console; limits are in brackets and `tests/pwa.test.ts` checks them. `tools/release/asc-listing.mjs` reads the `##` sections by title (Subtitle, Promotional text, Keywords, Description, What's new, Review notes), so keep those headings. That script still sets the scaffold's Games categories: change them to Health & Fitness before running it.

| | |
|---|---|
| Publisher | 302 Comedy LLC |
| Bundle id / application id | `com.comedy302.barbellbadger` |
| Price | Free. No in-app purchases, no subscription. |
| Category | App Store: Health & Fitness (primary), Sports (secondary). Play: Health & Fitness. |
| Privacy policy URL | `https://kaiserleib.github.io/barbell-badger/privacy.html` |
| Data collected | None (see "Privacy answers" below). |
| Ads | No |
| Devices | iPhone and iPad (universal; iPad rotates freely and letterboxes); Android phones, portrait |

## Name [30]
Barbell Badger

## Subtitle (App Store) [30]
Lift log with a badger coach

## Short description (Play) [80]
A barbell log for 5×5, Madcow and 5/3/1, with a badger who keeps your streak.

## Promotional text (App Store) [170]
Tap a circle when you finish a set. Barbell Badger works out every weight, moves your program on after each workout, and keeps your streak. No account, no subscription.

## Keywords (App Store) [100]
5x5,madcow,531,strength,weightlifting,powerlifting,gym,log,tracker,squat,deadlift,bench,offline

## Description [4000]
Barbell Badger is a barbell workout log with a coach who keeps score. It opens on today's workout. Each lift is a row of circles, one per set: tap a circle when you finish the set, tap again if you came up a rep short. The rest clock starts on its own.

YOUR PROGRAM, WORKED OUT FOR YOU
Pick a program and enter your starting weights once. Barbell Badger works out the weight for every set and, after each workout, moves your weights on by that program's rules, including deloads when you stall.

- 5×5 A/B: squat every workout, alternating bench and row with overhead press and deadlift.
- Madcow 5×5: heavy, light and medium days with ramping sets and weekly progress.
- 5/3/1: four-week training-max waves with an as-many-reps-as-possible last set.
- 5/3/1 + 5×10: the same, with five sets of ten afterwards.
- Custom: build your own days from 43 lifts (barbell, dumbbell, bodyweight, machine and cable), with fixed reps or rep ranges.

MEET BRICK
Brick is a pixel-art badger in a red sweatband. He counts your streak, flexes when it keeps going, and gently mocks you when you skip a workout. He never mocks how much you lift, only whether you showed up. Stay away long enough and he falls asleep.

THE DETAILS
- Tap a weight to change it for today or from now on, with the plates to load on each side of the bar.
- Pounds or kilograms, your own bar weight and smallest plate.
- Separate rest times for easy, hard and failed sets.
- A history of every workout, with your best weight for each lift.
- Resume a workout you left halfway.

NOTHING LEAVES YOUR PHONE
No account, no sign-in, no subscription, no ads and no tracking. Your log stays on your phone and the app works without an internet connection.

## What's new
First release.

## Review notes (App Store)
Purpose and audience: a workout log for people who train with a barbell. The user follows a strength program (or builds their own), marks each set as it is done, and the app calculates the next workout's weights. The badger mascot comments on how regularly they train.

Access: no account, login or setup. Launch the app, tap PICK A PROGRAM, choose 5×5 A/B, tap START to accept the suggested starting weights, then START on the home screen. Tap the circles to mark sets and FINISH to see the results screen with next time's weights.

Purchases: none. The app is free with no in-app purchases or subscriptions.

External services: none. The app makes no network requests. There are no analytics or third-party SDKs. The only link out is Settings → PRIVACY POLICY, which opens our policy page in the browser.

Health data: the app does not read from or write to HealthKit or Health Connect. The workout log is stored only on the device.

Regions: the app works the same in every region.

Regulated or third-party material: none. All art and sound are original and generated in code. Program names describe public training templates and use no brand names.

## Privacy answers
- App Store App Privacy: **Data Not Collected.** No data is collected from the app, by us or by any third-party code.
- Play Data safety: no data collected, no data shared. Data is not encrypted in transit because none is transmitted. Users can delete their data in the app (Settings → RESET PROGRESS) or by uninstalling it.
- Play: no ads; target audience 18 and over (a training log, not designed for children); not a news app; no government affiliation.
- Account deletion: not applicable, the app has no accounts.

## Age rating answers
Everything "none": no violence, sexual content, profanity or crude humour, drugs, alcohol or tobacco, gambling, horror, medical or treatment information, user-generated content, messaging, web access or location. The coach's teasing is mild and only about attendance. Expected: 4+ (App Store), Everyone / PEGI 3 (Play).

## Screenshots
Per `docs/design.md` → "Dev moments": home on `?save=all`, the workout on `?save=lifting`, results after finishing it, history on `?save=all`, home on `?save=asleep`. `tools/release/screenshots.mjs` (rewritten for these in T09) writes `store/screenshots/ios` (1290×2796, the 6.9" slot), `store/screenshots/ipad` (2048×2732) and `store/screenshots/android` (1080×1920), all gitignored.

## Play feature graphic (1024×500)
`node tools/release/feature-graphic.mjs` composes `store/screenshots/feature-graphic.png` from the Android screenshots.
