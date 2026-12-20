# Store listing: Barbell Badger

> The single source for App Store Connect and the Play Console, version 1.0.0. **Nothing has been uploaded or submitted.** Everything for Google is under "Google Play" near the end; the steps for the owner are in "The owner's click list" (App Store, then Play). Limits are in brackets and `tests/pwa.test.ts` checks them. `tools/release/asc-listing.mjs` reads the `##` sections by title (Subtitle, Promotional text, Keywords, Description, What's new, Review notes), so keep those headings and keep everything that is not for Apple out of those sections.

| | |
|---|---|
| Publisher | 302 Comedy LLC |
| Bundle id / application id | `com.comedy302.barbellbadger` (permanent after the first upload) |
| Version | 1.0.0, build 1 (Android `versionCode` 1) |
| Price | Free. No in-app purchases, no subscription. |
| Category | App Store: **Health & Fitness** primary, **Sports** secondary. Play: **Health & Fitness** (an app, not a game). |
| Copyright | 2026 302 Comedy LLC |
| Marketing URL | `https://kaiserleib.github.io/barbell-badger/` |
| Privacy policy URL | `https://kaiserleib.github.io/barbell-badger/privacy.html` |
| Support URL | `https://kaiserleib.github.io/barbell-badger/privacy.html` (its Contact section has the support address; the same pattern as the sibling apps) |
| Data collected | None. App Privacy: "Data Not Collected". Play Data safety: no data collected, no data shared. |
| Ads | No |
| Devices | iPhone and iPad (universal; portrait on iPhone, iPad rotates freely and letterboxes). iOS 15 or later. Android 7.0 (API 24) or later, portrait on phones (see "Google Play" → "Tablets"). |
| Language | English |

## Name [30]
Barbell Badger

## Subtitle (App Store) [30]
Lift log with a badger coach

## Short description (Play) [80]
A barbell log for 5×5 and wave programs, with a badger who keeps your streak.

## Promotional text (App Store) [170]
Tap a circle when you finish a set. Barbell Badger works out every weight, moves your program on after each workout, and keeps your streak. No account, no subscription.

## Keywords (App Store) [100]
5x5,strength,weightlifting,powerlifting,gym,log,tracker,squat,deadlift,bench,offline,barbell,lifting

## Description [4000]
Barbell Badger is a barbell workout log with a coach who keeps score. It opens on today's workout. Each lift is a row of circles, one per set: tap a circle when you finish the set, tap again if you came up a rep short. The rest clock starts on its own.

YOUR PROGRAM, WORKED OUT FOR YOU
Pick a program and enter your starting weights once. Barbell Badger works out the weight for every set and, after each workout, moves your weights on by that program's rules, including deloads when you stall.

- 5×5 Linear: squat every workout, alternating bench and row with overhead press and deadlift.
- Angry Bovine: heavy, light and medium days with ramping sets and weekly progress.
- 4-Week Wave: four-week training-max waves with an as-many-reps-as-possible last set.
- 4-Week Wave + 5×10: the same, with five sets of ten afterwards.
- Custom: build your own days from 43 lifts (barbell, dumbbell, bodyweight, machine and cable), with fixed reps or rep ranges.

MEET BRICK
Brick is a pixel-art badger in a red sweatband. He counts your streak, flexes when it keeps going, and gently mocks you when you skip a workout. He never mocks how much you lift, only whether you showed up. Stay away long enough and he falls asleep.

THE DETAILS
- Tap a weight to change it for today or from now on, or type it on a number pad. The plates to load on each side of the bar are shown with it.
- Pounds or kilograms, your bar's weight and your smallest plate.
- Separate rest times for easy, hard and failed sets.
- A history of every workout, with every set's weight and reps.
- Resume a workout you left halfway.

NOTHING LEAVES YOUR PHONE
No account, no sign-in, no subscription, no ads and no tracking. Your log stays on your phone and the app works without an internet connection.

Barbell Badger keeps a log and does the arithmetic of a training program. It is not medical advice: lift within your limits, and ask a doctor before starting a training program if you have any doubt.

## What's new
First release.

## Review notes (App Store)
Purpose and audience: a workout log for adults who train with a barbell. The user follows a strength program (or builds their own), marks each set as it is done, and the app calculates the next workout's weights. The badger mascot comments on how regularly they train. The app gives no medical advice and makes no health claims.

Access: no account, login or setup, so there are no demo credentials. Nothing needs a network connection. Launch the app, tap PICK A PROGRAM, choose 5×5 LINEAR, tap START to accept the suggested starting weights (or tap a weight's number to type one on the number pad), then START on the home screen. Tap the circles to mark sets and FINISH to see the results screen with next time's weights. HISTORY on the home screen lists finished workouts.

Purchases: none. The app is free with no in-app purchases or subscriptions, and shows no ads.

External services: none. The app makes no network requests. There are no analytics or third-party SDKs. The only link out is Settings > PRIVACY POLICY, which opens our policy page in Safari.

Health data: the app does not read from or write to HealthKit, uses no sensors and asks for no permissions. The workout log is typed in by the user and stored only on the device.

Resetting: Settings > RESET PROGRESS erases the log, the program and the weights.

iPad: the app is universal. It is a portrait layout; on iPad it rotates freely and is letterboxed.

Regions and language: the app works the same in every region. It is in English.

Third-party material: none. All art and sound are original and generated in code. The built-in programs are widely published set-and-rep templates, named by their schemes; the app is not affiliated with or endorsed by any author or publisher.

A screen recording of the build is available on request.

## Contact for App Review
Entered by hand in App Store Connect (App Review Information). Not kept in this public repository.

| Field | Value |
|---|---|
| First name | *(owner fills in)* |
| Last name | *(owner fills in)* |
| Phone | *(owner fills in)* |
| Email | *(the owner's contact address)* |
| Sign-in required | No |

## Category
**Health & Fitness** primary, **Sports** secondary on the App Store; an app (not a game) under **Health & Fitness** on Play. `tools/release/asc-listing.mjs` sets `HEALTH_AND_FITNESS`, then `SPORTS`. The built app's Info.plist carries `LSApplicationCategoryType` = `public.app-category.healthcare-fitness`. `tests/pwa.test.ts` holds both.

Being a fitness app brings two extra forms, both answered below: the App Store's "Health or wellness topics" age-rating question and Play's Health apps declaration.

## No health claims
The listing, the screenshots and any ad for this app describe a log and a calculator, and promise nothing about the user's body.

- Do not use: lose weight, burn fat, build muscle fast, get stronger "guaranteed", injury prevention, rehab, therapy, "clinically", "proven", "doctor recommended".
- "Works out the weight", "moves your weights on", "keeps your streak" are fine: they are what the app does.
- No before/after pictures, no body images.

## Claims checked against the build
| The listing says | Where it is true |
|---|---|
| 5×5 Linear, Angry Bovine, 4-Week Wave, 4-Week Wave + 5×10, Custom | `BUILT_IN` in `src/lift/programs.ts` plus the custom program; all five were on the program screen in the Android emulator (under their earlier names; see Content rights) |
| 43 lifts: barbell, dumbbell, bodyweight, machine and cable | `LIFTS` in `src/lift/library.ts`: 43 entries (19 barbell, 8 dumbbell, 8 bodyweight, 4 machine, 4 cable) |
| Fixed reps or rep ranges | `src/lift/custom.ts`: a slot with `max > min` is a range |
| Deloads when you stall | the `linear`, `advance` and `cycle` rules in `src/lift/programs.ts` each carry a `deload` |
| An as-many-reps-as-possible last set | the `amrap` sets of the 4-Week Wave programs |
| Tap again if a rep short; the rest clock starts on its own | `tapOutcome` in `src/scenes/workoutView.ts`; seen in the emulator |
| Today only or from now on; a number pad; plates per side | `WeightOverlay` (TODAY ONLY / FROM NOW ON, `plateText`), `NumPadOverlay`; the number pad was used in the emulator and the simulator |
| Pounds or kilograms, bar weight, smallest plate | Settings: UNITS, BAR (15, 25, 33, 35 or 45 lb; 10, 15 or 20 kg), SMALLEST PLATE |
| Separate rest times for easy, hard and failed sets | Settings: EASY REST, HARD REST, FAILED REST |
| A history with every set's weight and reps | `HistoryScene` and `EntryOverlay` |
| Resume a workout you left halfway | home shows RESUME; seen after a force-stop in the emulator |
| He falls asleep | `src/coach/mood.ts`: 14 days overdue |
| No account, ads, tracking; nothing leaves the phone; works offline | `tests/pwa.test.ts` → "nothing in the app talks to a network"; see "App Privacy" |

**Changed for 1.0.0 because it was not true:** the description said the history shows "your best weight for each lift". The app keeps no personal bests; the line now says what the history does show.

## Age rating answers
App Store Connect's questionnaire, as `tools/release/asc-listing.mjs` declares it. **Expected rating: 4+.** Apple changes the questions: read them again in App Store Connect after the script has run.

| Question | Answer | Why |
|---|---|---|
| Cartoon or fantasy violence | None | |
| Realistic violence | None | |
| Prolonged graphic or sadistic realistic violence | None | |
| Guns or other weapons | None | |
| Profanity or crude humor | None | Brick's teasing is mild and only about attendance. |
| Mature or suggestive themes | None | |
| Sexual content or nudity | None | |
| Graphic sexual content and nudity | None | |
| Horror or fear themes | None | |
| Alcohol, tobacco or drug use or references | None | |
| Medical or treatment information | None | The app gives none. |
| Simulated gambling | None | |
| Contests | None | |
| Gambling (real money) | No | |
| Loot boxes | No | |
| Advertising | No | |
| Unrestricted web access | No | The one link opens Safari at our own privacy page. |
| User-generated content | No | The log is shown to nobody else. |
| Messaging and chat | No | |
| Social media | No | |
| Shared location | No | |
| Dating and relationships | No | |
| Health or wellness topics | No | **Arguable: see below.** |
| Parental controls | No | |
| Age assurance | No | |

**Arguable, and what was answered:**

- **Health or wellness topics: No, but the owner should read this one on the day.** The script answers No on the reading that the question is about health information and advice, and the app gives none: it records sets and adds weight by a rule. But the app is a fitness app filed under Health & Fitness. If Apple's wording covers fitness and exercise content as such, the honest answer is Yes; change `healthOrWellnessTopics` to `true` in `asc-listing.mjs` and run it again. It would not change what the app is; it may move the age band.
- **Profanity or crude humor: None.** Brick mocks skipped workouts ("gently", and never the weight lifted). No profanity in any line (`src/content/brick.ts`).

## App Privacy
App Store Connect → App Privacy: **"Data Not Collected"**. This form is entered on the web (the API does not set it). Line by line:

| Claim | Evidence |
|---|---|
| The app makes no network requests | No `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `EventSource` or `importScripts` in any non-test file under `src/` (`tests/pwa.test.ts` → "nothing in the app talks to a network" fails the build otherwise). On the Android emulator the app's uid moved 0 bytes over a whole first run (`docs/mobile.md`). |
| The service worker does not run in the app | `registerServiceWorker()` in `src/platform/select.ts` returns at once inside the native shell. |
| Storage is on the device only | `@capacitor/preferences` (UserDefaults) through `src/platform/capacitor/storage.ts`. No iCloud key-value store, no CloudKit, no sync. (A device backup the user makes includes it, as for any app; the privacy page says so.) |
| No health data | No HealthKit entitlement or framework, no usage-description keys. |
| No analytics, no ads, no tracking | No such SDK is in `package.json`. `PrivacyInfo.xcprivacy` declares `NSPrivacyTracking` false, no tracking domains and no collected data types. |
| No permissions | Info.plist has no usage-description keys. |
| Required-reason API | UserDefaults, reason `CA92.1` (the app's own data), declared in `ios/App/App/PrivacyInfo.xcprivacy`. |

Every Capacitor package in `package.json`, and what it does:

| Package | In the native apps | What it does | Collects |
|---|---|---|---|
| `@capacitor/core`, `@capacitor/ios`, `@capacitor/android` | Yes | The web view shell and the bridge to native code. | Nothing |
| `@capacitor/app` | Yes | Tells the app when it goes to the background and comes back (pause, save), and passes on Android's Back. | Nothing |
| `@capacitor/haptics` | Yes | The tap on every button (Taptic engine; the vibrator on Android). | Nothing |
| `@capacitor/preferences` | Yes | Reads and writes the save in UserDefaults / SharedPreferences. | Nothing: on the device only |
| `@capacitor/screen-orientation` | Yes | Asks for portrait on phones. | Nothing |
| `@capgo/native-purchases` | **No** | StoreKit / Play Billing, for a future paid version. Left out of the native builds by `includePlugins` in `capacitor.config.ts`; nothing calls it. | Not present |

## Export compliance
The app uses no encryption of its own and makes no network connections. `ITSAppUsesNonExemptEncryption` is `false` in Info.plist, so App Store Connect does not ask at upload. If it asks anyway: the app uses no non-exempt encryption.

## Content rights
All text, art, music and sound are original to 302 Comedy LLC; the art and sound are generated in code. `asc-listing.mjs` answers "does not use third-party content". The built-in programs are set-and-rep schemes described in the app's own words, under the app's own names: 5×5 LINEAR, ANGRY BOVINE, 4-WEEK WAVE and 4-WEEK WAVE + 5×10. The names were changed on 2026-12-20 at the owner's instruction, before any release, and no third-party program names are used in the app or in this listing. The internal program ids in saves and code were left as they were and are never shown.

## Screenshots
`node tools/release/screenshots.mjs` (against `npx vite --port 5141`, or `SHOT_URL` for another server) writes one folder per store slot under `store/screenshots/` (gitignored):

| Folder | Size | Slot |
|---|---|---|
| `ios` | 1290×2796 | App Store 6.9" (`APP_IPHONE_67`) |
| `ipad` | 2064×2752 | App Store 13" (`APP_IPAD_PRO_3GEN_129`) |
| `android` | 1080×1920 | Play phone |
| `android-tablet7` | 1440×2560 | Play 7-inch tablet |
| `android-tablet10` | 2160×3840 | Play 10-inch tablet |

Five moments, in store order (`docs/design.md` → "Dev moments"). The lifter in them is the dev saves' invented one. They are taken in headless Chromium from the dev server, not from a device; the iPad set shows the portrait layout letterboxed, as the app is on an iPad.

1. `1-home`: home on a 30-workout streak, Brick flexing, today's workout.
2. `2-workout`: a workout in progress: two sets marked, the rest clock running.
3. `3-results`: every set made: next time's weights go up, the streak counts 31.
4. `4-history`: the log.
5. `5-asleep`: home after 20 days away: Brick asleep, the streak lost.

## Play feature graphic and icon
`node tools/release/feature-graphic.mjs` (same dev server, after the screenshots) writes `store/screenshots/feature-graphic.png` (1024×500, no alpha: Brick flexing, the logo, and the workout and results screens; nothing touches an edge) and `store/screenshots/play-icon-512.png` (512×512, the PWA icon from `tools/pwa/icons.ts`, the same art as the launcher icon).

## Google Play
Everything the Play Console asks for, in the order it asks. The text fields are the sections above ("Name", "Short description (Play)", "Description"); this section adds what only Google asks. "No health claims" binds all of it. Choices that are the owner's alone are marked **Owner's choice**.

### Store listing fields
| Field | Value |
|---|---|
| App name [30] | Barbell Badger |
| Short description [80] | The "Short description (Play)" section above. No price words, no "best", no ranking. |
| Full description [4000] | The "Description" section above, unchanged. |
| App or game | App |
| Category | **Health & Fitness** |
| Tags | Chosen in the console from Play's own list (up to five; the list cannot be read from here, so names may differ). Suggested, if offered: Workout, Weightlifting (or Strength training), Fitness tracker, Bodybuilding. Pick nothing with "weight loss", "diet" or "medical" in it. |
| Contact email | *(the owner's contact address: it is shown publicly on the store page. The address on the privacy page's Contact section is the one already published.)* |
| Contact phone | Leave empty (optional). |
| Website | `https://kaiserleib.github.io/barbell-badger/` |
| Privacy policy | `https://kaiserleib.github.io/barbell-badger/privacy.html` |
| App icon | `store/screenshots/play-icon-512.png` |
| Feature graphic | `store/screenshots/feature-graphic.png` |
| Phone screenshots | all five in `store/screenshots/android/`, in name order |
| 7-inch tablet screenshots | all five in `store/screenshots/android-tablet7/` |
| 10-inch tablet screenshots | all five in `store/screenshots/android-tablet10/` |
| Video | None |

### Release notes for 1.0.0 [500]
First release. A barbell workout log with a badger coach: pick 5×5 Linear, Angry Bovine, 4-Week Wave or your own program, tap a circle for each set, and the app works out next time's weights. No account, no ads, and your log never leaves your phone.

### Pricing and distribution
| Question | Answer |
|---|---|
| Free or paid | **Free.** (A free app can never be made paid on Play.) |
| In-app products | None. No Play Billing library is in the build. |
| Contains ads | No |
| Countries and regions | All of them. **Owner's choice.** |
| Managed publishing | **Owner's choice.** Off means the app goes live the moment Google approves it; on means it waits for a click. |

### Data safety form
The form's first question decides the rest.

| The console asks | Answer | Why |
|---|---|---|
| Does your app collect or share any of the required user data types? | **No** | Nothing the user enters, and nothing about the user or the device, leaves the device. Google counts data as "collected" only when it is sent off the device; a workout log that stays in the app's own storage is not. |
| Is all of the user data collected by your app encrypted in transit? | Not asked after "No". If shown: not applicable, nothing is transmitted. | |
| Do you provide a way for users to request that their data is deleted? | Not asked after "No". If shown: no request is needed, because nothing is held anywhere but the device. Settings → RESET PROGRESS erases the log in the app; uninstalling does the same. | |
| Account creation and account deletion URL | Does not apply: the app has no accounts and no sign-in. | |
| Privacy policy | `https://kaiserleib.github.io/barbell-badger/privacy.html` | |

The store page will then read "No data collected" and "No data shared with third parties".

Evidence, line by line:

| Claim | Evidence |
|---|---|
| No network calls in the app's code | `tests/pwa.test.ts` → "nothing in the app talks to a network". |
| Nothing was sent when it ran | On the Android 16 emulator, a first run (pick a program, type a weight, start a workout, mark sets, Back, force-stop and relaunch, Settings, the privacy link) left **no traffic entry** for the app's uid in `dumpsys netstats detail`, while Chrome, which opened the policy page, had one. The app has no text fields (the number pad is drawn by the app), so the web view's autofill request that Sensible Stars had to stop does not arise. |
| The `INTERNET` permission is not used to reach the internet | Capacitor needs it for the web view to load the app's own files from `https://localhost`, which is the app's bundle, not a server. |
| Storage is on the device only | `@capacitor/preferences` (SharedPreferences) through `src/platform/capacitor/storage.ts`. |
| No copy in Google's cloud backup | `android:allowBackup="false"` and `res/xml/data_extraction_rules.xml` exclude everything from cloud backup. A direct phone-to-phone transfer during set-up still carries the save. |
| No health data from the device | No Health Connect, no sensors, no `ACTIVITY_RECOGNITION` or body-sensor permission. |
| No analytics, ads or SDKs that collect | None is in `package.json` or in `android/app/capacitor.build.gradle`. No advertising ID: the merged manifest has no `com.google.android.gms.permission.AD_ID`. |
| No accounts | There is no sign-in anywhere. |

Permissions in the final merged manifest, all of them:

| Permission | Why it is there |
|---|---|
| `android.permission.INTERNET` | Capacitor's web view loads the app's own bundled files from `https://localhost`. No remote host is contacted. |
| `android.permission.VIBRATE` | `@capacitor/haptics`: the tap on every button (Settings → HAPTICS turns it off). |
| `com.comedy302.barbellbadger.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` | Declared by the AndroidX core library for the app's own internal broadcasts (signature level: no other app can hold it). Not a user-facing permission. |

### App content declarations
| Declaration | Answer |
|---|---|
| Privacy policy | The URL above. |
| Ads | No, the app does not contain ads. |
| App access | All functionality is available without special access. No login, no account, no code. |
| Content rating | The questionnaire below. |
| Target audience and content | **18 and over** only. See below. |
| News app | No |
| Data safety | As above. |
| Advertising ID | No, the app does not use an advertising ID. |
| Government app | No |
| Financial features | My app doesn't provide any financial features. |
| Health apps | **Activity and Fitness.** See "Health apps declaration" below. |

### Content rating questionnaire (IARC)
Email address: the owner's contact address (the certificate is sent there). Category: **All other app types** (it is not a game, and it has no social or communication features). Google and IARC reword the questions; these are the subjects they cover.

| Question | Answer | Why |
|---|---|---|
| Violence | No | |
| Fear, horror or disturbing content | No | |
| Sexuality, nudity or sexual content | No | |
| Language: profanity or crude humour | No | Brick's teasing is mild, about attendance only, with no profanity. |
| Controlled substances: drugs, alcohol or tobacco | No | No supplements, no drugs, nothing to buy. |
| Gambling, simulated or real | No | |
| Does the app let users interact or exchange content with each other? | No | |
| Does the app share the user's current location with other users? | No | The app never reads the device's location. |
| Does the app let users buy digital goods? | No | |
| Is it a web browser or search engine? | No | The one link opens the system browser at our own privacy page. |
| Is it primarily a news or educational product? | No | |

**Expected rating: Everyone (ESRB), PEGI 3, USK 0, and "3+" on Play's own scale.** That is the content rating; it is separate from the target age below.

### Target audience and content
**Target age: 18 and over.** Tick only "18 and over". It is a training log for adults who lift with a barbell, it is not designed for children, and including any group under 13 would bring in the Families policy and its extra requirements. **Owner's choice** if a wider band (16 and over) is wanted; nothing in the app depends on it.

The console then asks whether the store listing could unintentionally appeal to children. The art is pixel art with a cartoon badger. **Owner's choice;** answering Yes is the cautious answer and only adds a "Not designed for children" label to the store page.

### Health apps declaration
Google makes every app answer this form, and an app in Health & Fitness is expected to tick something on it.

The form's lists, as Google's help page gave them on 2026-12-11 (read by the Sensible Stars release; not read again today): under *Health and fitness*: **Activity and Fitness**; Nutrition and Weight Management; Period Tracking; Sleep Management; Stress Management, Relaxation, Mental Acuity. Under *Medical*: Diseases and Conditions Management; Clinical Decision Support; Disease Prevention and Public Health; Emergency and First Aid; Healthcare Services and Management; Mental and Behavioral Health; Medical Reference and Education; Medication and Treatment Management; Physical Therapy and Rehabilitation; Reproductive and Sexual Health; Medical Device Apps. Then human subjects research, and "My app doesn't provide any health features".

**Answer: tick "Activity and Fitness" and nothing else.** A workout log is exactly that item. Nothing under *Medical* applies: the app gives no medical information, manages no condition, and is not a device. Not "Nutrition and Weight Management": the "weight" in the app is the barbell's, not the user's, and it tracks no food or body weight. Human subjects research: No.

What follows from ticking it: Play's Health Content and Services policy applies, which for this app means what is already true: a privacy policy on the listing and in the app, no misleading health claims, and no access to health data it does not need. **The app does not use Health Connect** and requests no health, body-sensor or activity-recognition permission, so the Health Connect declaration and the permissions declaration form do not apply; if the console asks, answer that the app does not access Health Connect data. If the form asks whether the app is a regulated medical device or needs a regulatory approval: No.

### Tablets
The activity is `android:screenOrientation="portrait"`. The build targets API 36, and from Android 16 the system ignores an orientation lock on screens 600dp wide and larger: on those tablets and foldables the app rotates and resizes freely and letterboxes its portrait layout, as it does on iPad. On older tablets it stays in portrait. The Play Console may show a warning that the app restricts orientation on large screens: it is a warning, not a blocker. No tablet, real or emulated, has run the build.

## The owner's click list
Nothing below has been done. Before either store: **back up the Android upload key.** Copy `~/keystores/barbell-badger-upload.jks` and the four `RELEASE_*` lines of `android/local.properties` somewhere that is not this Mac (a password manager entry with the file attached is enough). And tap through the app once on a real iPhone and a real Android phone: neither has run it yet.

### App Store
The App Store Connect API key's issuer id is not on this Mac, so nothing has been pushed with the `asc-*.mjs` scripts and no signed build has been exported. Either add `ASC_KEY_ID` and `ASC_ISSUER_ID` to `.env.local` (the key file goes in `~/.appstoreconnect/private_keys/`) and let the scripts do steps 3, 4 and 6, or do them by hand.

1. **Register the bundle id.** developer.apple.com → Certificates, Identifiers & Profiles → Identifiers → + → App IDs → App. Description `Barbell Badger`, bundle id `com.comedy302.barbellbadger`, explicit. No capabilities (no HealthKit, no iCloud, no push).
2. **Create the app record.** App Store Connect → Apps → + → New App. Platform iOS; name `Barbell Badger`; primary language English (U.S.); the bundle id above; SKU `barbell-badger`; full access.
3. **Upload the build.** `set -a; . ./.env.local; set +a; tools/release/ios.sh` archives, signs and uploads (needs the three values in `.env.local`). By hand instead: `npx cap open ios`, pick the team under Signing & Capabilities **without committing the change** (the repo is public and holds no team id), Product → Archive, Distribute App → App Store Connect.
4. **Fill the listing.** `node tools/release/asc-listing.mjs` sets the subtitle, privacy URL, categories, copyright, description, keywords, promotional text, URLs, content rights, the age rating and the review notes. By hand: the same fields from this file.
5. **Age rating.** Read the questionnaire as it stands. Everything is None/No; decide "Health or wellness topics" (see "Age rating answers").
6. **Screenshots.** `node tools/release/asc-screenshot-set.mjs ios APP_IPHONE_67` and `node tools/release/asc-screenshot-set.mjs ipad APP_IPAD_PRO_3GEN_129`, or drag `store/screenshots/ios/*` into the 6.9" slot and `store/screenshots/ipad/*` into the 13" iPad slot.
7. **App Privacy** (on the web only): Get Started → "No, we do not collect data from this app" → Publish. Privacy policy URL as above.
8. **Pricing and availability.** Price: Free. Availability: all countries (**owner's choice**).
9. **App Review Information.** Your name, phone and the owner's contact address; sign-in required: No; the notes are the "Review notes" section.
10. **TestFlight.** When the build finishes processing, install it on an iPhone and an iPad. Check: Settings → PRIVACY POLICY opens Safari; every tap gives a light tick (Settings → HAPTICS on); the layout clears the Dynamic Island and the home indicator; on iPad it rotates and letterboxes; leave mid-workout, kill the app, and RESUME is there.
11. **Submit.** Select the build on the version page, answer export compliance if asked (no encryption), Add for Review → Submit.

### Google Play
On a laptop, in the Play Console, in this order. Expect to accept terms in three places; they are marked **(accept)**.

1. **Create app.** All apps → Create app. App name `Barbell Badger`; default language English (United States); App; Free. Tick both declarations: the **Developer Program Policies (accept)** and the **US export laws (accept)**. Create.
2. **Dashboard → "Set up your app"**, each task in turn, with the answers from "App content declarations" above: privacy policy; app access; ads; content rating (the questionnaire); target audience (18 and over); data safety; government apps; financial features; health apps (Activity and Fitness); advertising ID if listed.
3. **Store settings.** Category Health & Fitness; tags; contact email (the owner's contact address), website.
4. **Main store listing.** Name, short description and full description from this file; the icon, the feature graphic, and the three screenshot sets from `store/screenshots/` as in "Store listing fields". Save.
5. **Internal testing → Create new release.** The console offers **Play App Signing: accept Google-managed signing (accept its terms)**. Google keeps the app signing key; ours is only the upload key, whose SHA-256 is in `docs/mobile.md` → "Store release". Upload `android/app/build/outputs/bundle/release/app-release.aab`. Release name `1.0.0 (1)`. Paste the release notes. Save, review, roll out to internal testing.
6. **Internal testing → Testers.** Pick the existing tester list or make one. Copy the opt-in link, open it on an Android phone, install, and walk the first run. **No real Android device has run this app yet: this is the first time.** Check Settings → PRIVACY POLICY, the buzz on taps, Back on each screen, and that the screen is not cut off.
7. **Countries.** Production → Countries/regions → add all (**owner's choice**).
8. **Production → Create new release → Add from library**, choose the same bundle, same notes. Save.
9. **Publishing overview.** Decide managed publishing (**owner's choice**), then "Send changes for review".

**What cannot be shortcut.** A *personal* developer account created after 13 November 2023 must first run a closed test with at least 12 testers who stay opted in for 14 days in a row, and then apply for production access. The sibling apps suggest the rule does not apply to this account: Book Smart Blackjack went from internal testing to a production review in two days with no closed test (`../book-smart-blackjack/docs/mobile.md`). Look at Production in the left menu: if "Create new release" is there, it does not apply.

Google's review of a new app usually takes a few days and can take longer.
