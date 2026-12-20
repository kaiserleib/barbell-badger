# Mobile: PWA, devices, Capacitor, store release

The same `dist/` runs in three places: a browser tab, an installed PWA, and the Capacitor shell for iOS and Android. Platform services (storage, haptics, lifecycle, orientation, store) sit behind `src/platform/platform.ts`.

- **Web/PWA:** `createWebPlatform()` uses localStorage, `navigator.vibrate`, `visibilitychange`/`pagehide`, and the Screen Orientation API.
- **Native:** `createCapacitorPlatform()` in `src/platform/capacitor/` uses Preferences, Haptics, `App.pause`/`resume`, ScreenOrientation and SystemBars.
- **Selection:** `main.ts` awaits `selectPlatform()` (`src/platform/select.ts`) before anything subscribes to the platform. It checks `window.Capacitor?.isNativePlatform()`, which the native shell injects before any page script runs, and only then `import()`s the Capacitor code. The web entry chunk never contains Capacitor; it lives in lazy chunks that are not precached.

**The game's identity lives in one place:** `game.config.json` (slug, name, bundle id, publisher, site, theme color). `src/config.ts` and `tools/release/config.mjs` read it. `package.json`, `capacitor.config.ts`, `index.html` and `public/manifest.webmanifest` repeat the values because their loaders can't import it; `tests/pwa.test.ts` fails if they drift.

## Testing on a phone over the LAN (fastest loop)

```sh
npm run dev            # vite --host: prints a http://192.168.x.y:5173 "Network" URL
```

1. Open the Network URL on the phone (same Wi-Fi). All dev flags work: `?mute`, `?save=fresh|all|late|asleep|lifting`, `?h=400`.
2. Debugging:
   - **iOS:** Settings → Safari → Advanced → Web Inspector, then on the Mac use Safari → Develop → *your iPhone*.
   - **Android:** enable USB debugging and open `chrome://inspect` on the desktop. This also gives you DevTools' Performance panel *on the real device*.
3. The dev server has no service worker (on purpose: HMR). To test the PWA, use a production build:

```sh
npm run build && npm run preview   # vite preview --host, port 4173
```

**Gotcha:** service workers and "Add to Home Screen" need a secure context. `localhost` counts; `http://192.168.x.y` does **not**. For a real install test on a phone, use one of:
- an HTTPS tunnel (`npx cloudflared tunnel --url http://localhost:4173`), or
- any static host (`dist/` is fully relative, `base: './'`, so it works from a sub-path such as GitHub Pages).
- **Android only:** USB port-forwarding in `chrome://inspect` → Port forwarding `4173 → localhost:4173`, then open `http://localhost:4173` on the phone.

## PWA

- **Manifest:** `public/manifest.webmanifest`. Display is `fullscreen` (falling back to `standalone`), orientation `portrait`, and the background and theme colors are `themeColor`.
- **iOS meta** in `index.html`: `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style=black-translucent`, an opaque 180 px `apple-touch-icon`, `viewport-fit=cover` with zoom disabled. The game sits inside `env(safe-area-inset-*)` (`engine/display.ts` measures them with a probe element and letterboxes inside them).
- **Icons are rendered from the game's sprites in code** (`tools/pwa/icons.ts`, the PNG encoder in `tools/pwa/png.ts`). No image files are committed. Web set: 192 and 512 "any", 512 maskable (art inside the 80% safe zone), the 180 apple-touch-icon and a 32 px favicon. The dev server serves them from memory, and the build emits them. *Redraw `renderScene()` once the game has real sprites.*
- **Service worker:** hand-written, about 50 lines (`tools/pwa/sw.js`); the build plugin (`tools/pwa/plugin.ts`) prepends the precache list.
  - **Precache list:** the `main` entry chunk, its static imports and CSS, `index.html`, the manifest and the icons. The dev tool pages and the lazy Capacitor chunks are left out.
  - **Versioning:** the cache name is a hash of the file list, the unhashed files' contents and the worker source. A new deploy installs a new worker, which calls `skipWaiting` and `clients.claim`, then deletes the old caches. The *next* launch runs the new version.
  - **Navigations** with any query string (`?seed=…`) are served from the cached `index.html`.
  - Lookups use `ignoreVary`: module scripts are CORS requests carrying an `Origin` header, so a server that sends `Vary: Origin` would otherwise never match and the game would boot to a black screen offline.
  - Registration is skipped in dev and inside the native shell (`registerServiceWorker()` in `select.ts`).

### Save durability on the web
The browser build keeps the save in `localStorage` (`barbell-badger.save`, JSON, versioned by `SAVE_VERSION` in `src/meta/schema.ts`). It survives reloads, new tabs and new deploys. Things that can still lose it:
- **Safari / iOS (ITP):** script-writable storage is deleted after **7 days of Safari use without a visit** to the site. **Home-screen installs are exempt.** Tell iPhone players to install it.
- **Eviction under storage pressure** (all browsers). At boot the web build calls `navigator.storage.persist()` (`src/platform/web/persist.ts`, guarded, failures ignored).
- **Clearing site data / private windows.** Private windows fall back to an in-memory save for the session.

If the game has progress worth protecting on the web, port the export/import code screen: `../captain-blastroid/src/meta/transfer.ts` and `../captain-blastroid/src/ui/saveTransfer.ts`.

### Install
- **iOS Safari:** Share → Add to Home Screen. It launches without browser chrome.
- **Android Chrome:** ⋮ → Install app (or the install prompt). It launches fullscreen in portrait.

## Capacitor (iOS + Android)

`capacitor.config.ts`: `appId` (**permanent once a build is uploaded to a store**), `appName`, `webDir: dist`, SystemBars `hidden: true` with `insetsHandling: 'css'`, iOS `contentInset: 'never'`.

`includePlugins` lists the plugins that go into the native projects. `@capgo/native-purchases` is installed but left out of that list: nothing is sold, so the apps carry no StoreKit or Play Billing code (add it back on the day the app sells something).

**`ios/` and `android/` are generated and committed** (stage 7, 2026-12-20). They were made like this:

```sh
npm run build
npx cap add ios && npx cap add android
CAP_ASSETS=1 npm run build              # re-renders every launcher icon + splash PNG in place
npx cap sync
```

**What the iOS project is set to** (`ios/App/App/Info.plist`, `ios/App/App.xcodeproj/project.pbxproj`): bundle id `com.comedy302.barbellbadger`, display name "Barbell Badger", version 1.0.0 (`MARKETING_VERSION`, kept equal to `package.json` by `tests/pwa.test.ts`), build 1, iOS 15.0 or later, universal (`TARGETED_DEVICE_FAMILY = "1,2"`), portrait only on iPhone, all four orientations on iPad and no `UIRequiresFullScreen`, `UIStatusBarHidden`, `ITSAppUsesNonExemptEncryption` false, `LSApplicationCategoryType` `public.app-category.healthcare-fitness`, no usage-description keys and no HealthKit. `ios/App/App/PrivacyInfo.xcprivacy` (added by hand to the project's resources) declares no tracking, no collected data, and the one required-reason API the app uses: UserDefaults, reason `CA92.1`, through Preferences. No Apple team id is in the project: `tools/release/ios.sh` passes it at export from `.env.local`. `ios/.gitignore` keeps build output out of git.

**What the Android project is set to** (`android/app/build.gradle`, `android/variables.gradle`, `android/app/src/main/AndroidManifest.xml`): application id and namespace `com.comedy302.barbellbadger`, app name "Barbell Badger", `versionName` 1.0.0 (kept equal to `package.json` by `tests/pwa.test.ts`), `versionCode` 1, `minSdk` 24 (Android 7.0), `compileSdk` and `targetSdk` 36.

- **Orientation.** `android:screenOrientation="portrait"` on the activity. With `targetSdk` 36, Android 16 and later ignore that lock on screens 600dp wide and larger, so tablets and foldables there rotate and resize the app and it letterboxes, as on iPad; older tablets stay in portrait. `NativeOrientation` skips its own lock on tablet-sized screens for the same reason.
- **Permissions in the merged manifest: three.** `INTERNET` (Capacitor's web view loads the bundled files from `https://localhost`; no remote host is contacted), `VIBRATE` (`@capacitor/haptics`), and `com.comedy302.barbellbadger.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` (AndroidX core declares it for the app's own broadcasts; signature level, not user-facing). No billing, no advertising id, no health or sensor permission. Check after a build: `grep uses-permission android/app/build/intermediates/merged_manifests/release/processReleaseManifest/AndroidManifest.xml`.
- **No cloud backup.** `android:allowBackup="false"` and `res/xml/data_extraction_rules.xml` (Android 12+) keep the log out of Google's backup, because the privacy policy says it is on the device only. A direct phone-to-phone transfer at set-up still carries it. It is one attribute to change back if the owner would rather a new phone restored the log from Google's backup; the privacy page would then have to say so.
- **The window is black** (`android:windowBackground` in `styles.xml`, `res/values/colors.xml`), like the page around the canvas. On a system web view older than 140 Capacitor insets the web view below the camera cutout, and the strip above it would otherwise show the theme's white.
- **Release signing** reads `RELEASE_*` from `android/local.properties` or the environment; without them the release build is unsigned, so another machine still builds.
- `android/.gitignore` keeps `local.properties`, build output, `*.jks`/`*.keystore`, the copied `app/src/main/assets/public` and the generated config files out of git.

To redo either from nothing, these are the settings to apply after `cap add`:
- **iOS** (`ios/App/App/Info.plist`): `UISupportedInterfaceOrientations` portrait only, `UIStatusBarHidden`. For a universal app, leave `UISupportedInterfaceOrientations~ipad` with all four and do not set `UIRequiresFullScreen`: iPad rotates freely and the game letterboxes (App Review asks for it). Set the display name, version and build number.
- **Android** (`AndroidManifest.xml`): `android:screenOrientation="portrait"` on the activity. Set `versionCode` / `versionName` in `android/app/build.gradle`, and add the release `signingConfig` reading `RELEASE_*` from `android/local.properties` (see "Store release").

iOS uses Swift Package Manager (Capacitor 8 default; no CocoaPods needed). `CAP_ASSETS=1` rewrites the PNGs `cap add` created at their existing sizes (iOS AppIcon and splash imageset; Android mipmaps, adaptive foreground and `drawable*/splash.png`); the output is deterministic, so re-running it doesn't churn git.

### Everyday workflow
```sh
npm run build && npx cap sync          # copy dist/ + plugin config into both projects
npx cap run ios                         # pick a simulator/device
npx cap run android                     # pick an emulator/device
npx cap open ios | android              # open Xcode / Android Studio
```

### Native platform behaviour (`src/platform/capacitor/`)
| Service | Implementation |
|---|---|
| Storage | `@capacitor/preferences` (UserDefaults / SharedPreferences), because iOS can evict WKWebView localStorage. On first native launch, every `barbell-badger.*` localStorage key is copied in once. Values already in Preferences win, and the marker key `barbell-badger.migratedFromLocalStorage` records that it ran. |
| Haptics | `@capacitor/haptics` `impact({style: LIGHT/MEDIUM/HEAVY})`, rejections swallowed. Callers still check `settings.haptics`. |
| Lifecycle | `App` `pause`/`resume`. `pause` pauses the loop and flushes the save (the workout in progress is written at once). `resume` resumes the loop without catch-up; the rest clock reads `Date.now()`, so it has kept counting. |
| Orientation | `@capacitor/screen-orientation` `lock({orientation:'portrait'})`, with the native manifests as the real guarantee. |
| System bars | `SystemBars` (core in Capacitor 8) hidden at launch by config and again on every resume. |
| Android back | `App` `backButton` is mapped to a synthetic Esc: it closes an overlay or does what the screen's back arrow does, instead of closing the app. From a workout that is home, with the workout kept (RESUME). On home, where there is nowhere to go back to, `HomeScene` calls `platform.leave`, which is `App.minimizeApp()`: the launcher comes forward and the app keeps running. |
| Store | `@capgo/native-purchases` behind `Platform.store` (`src/platform/capacitor/store.ts`): products, purchase, restore. Null on the web; `src/platform/web/devStore.ts` is a fake for dev. Nothing calls it, and the plugin's native half is not in the 1.0.0 builds (`includePlugins`; see "In-app purchases"). |
| External links | `openExternal` (`src/platform/web/external.ts`) is `window.open(url, '_blank')`: Capacitor hands that to Safari on iOS and to an `ACTION_VIEW` intent on Android. The one caller is Settings → PRIVACY POLICY. |

### Toolchain
| | Needs |
|---|---|
| Xcode | A current Xcode with an iOS simulator. Simulator build: `xcodebuild -project ios/App/App.xcodeproj -scheme App -sdk iphonesimulator -destination 'platform=iOS Simulator,name=<device>' -derivedDataPath ios/DerivedData build`. |
| Android SDK | Android Studio, or the command-line tools with `sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0"`. Set `ANDROID_HOME`, or put `sdk.dir=…` in `android/local.properties` (gitignored). |
| JDK | Capacitor 8 / AGP 8.13 need **JDK 21**, and Gradle 8.14 can't run on a JDK newer than 24 (Homebrew's `openjdk` is 27: "Unsupported class file major version 71"). `tools/release/android.sh` defaults to Homebrew's `openjdk@21` (`brew install openjdk@21`); set `JAVA_HOME` to override. |

**Android emulator.** `adb` and `emulator` are under the SDK (`/opt/homebrew/share/android-commandlinetools/platform-tools` and `/emulator`), not on PATH. The AVD `sensible_stars_api36` (shared with the sibling apps) runs headless: `emulator -avd sensible_stars_api36 -no-window -no-audio -no-snapshot -read-only`, then `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`, `adb shell am start -n com.comedy302.barbellbadger/.MainActivity`, `adb exec-out screencap -p > shot.png`, `adb shell input tap X Y`, and `adb emu kill` when done. On its 1080×2400 screen the canvas is drawn at 4 device px a pixel from (60, 228), so logical (x, y) is tapped at (60 + 4x, 228 + 4y).

Record what was actually built and run, and on what, in this file as you go: "builds" and "ran on a device" are different claims.

### Built and run so far (2026-12-20, version 1.0.0, build 1)

Toolchain: Xcode 26.6 with iOS 26.5 simulators; JDK 21, AGP 8.13, SDK 36; Android emulator with the `system-images;android-36;google_apis;arm64-v8a` image (Android 16, a Pixel 7 profile at 1080×2400, system web view 133).

**Seen running in the iOS Simulator**
- **Simulator build** (`xcodebuild … -sdk iphonesimulator`, Debug) installed and launched with `xcrun simctl` on the **iPhone 17 Pro Max** and **iPad Pro 13-inch (M5)** simulators. Both boot to home ("NO PROGRAM YET", PICK A PROGRAM). On the iPhone the canvas sits inside the safe areas, with the title clear of the Dynamic Island and the bottom row clear of the home indicator. On the iPad in portrait it is letterboxed with black bars at the sides and nothing cut off.
- **A first run on the iPhone simulator.** `simctl` cannot tap, so the shell was pointed at the dev server for one run (`server.url` in a copy of the built app's `capacitor.config.json`) and a throwaway page sent taps as synthetic pointer events through the dev hooks: PICK A PROGRAM, 5×5 LINEAR (then named otherwise), the squat's number, **225 typed on the number pad**, OK, START, START, two sets marked, back to home, SETTINGS (the panel with PRIVACY POLICY and RESET PROGRESS was on screen).
- **A save survives a relaunch, through Preferences.** The ordinary build, with the bundled files, was then installed over that one and launched: home showed WORKOUT A, "2/15 SETS", squat 5×5 225 LB and RESUME.

**Seen running in the Android emulator** (the debug APK of the same sources, driven with `adb shell input tap`)
- The APK that ran was built just before the window behind the camera cutout was changed from the theme colour to black (one colour resource); the bundle and APK were rebuilt after it and that rebuild was not run again.
- **Launches in portrait** to home. The canvas is drawn at four device px a pixel with black bars at the sides (1080 is not a whole multiple of 240) and nothing is cut off.
- **Pick a program and log a set.** PICK A PROGRAM listed all five programs; the first one (5×5 LINEAR, as it is now named); on START WEIGHTS a tap on the squat's number opened the **number pad**, 1 3 5 OK set 135 LB; START; START on home; two squat circles tapped and saved as done.
- **Haptics go through the plugin.** logcat showed a `Haptics` `impact` call with `{"style":"LIGHT"}` for each tap (19 over the run), and `Preferences` `set` with the save after each change. Whether the emulator's "vibrator" would be felt is not something an emulator can show.
- **Back button.** On the program list it went back to home. In the workout it went to home with the workout kept (RESUME, "2/15 SETS"). With Settings open it closed Settings. On home it put the app in the background (`App.minimizeApp`; the launcher came forward, the process stayed alive) and the app came back where it was. It never closed the app or lost a set.
- **A save survives force-stop.** `am force-stop` mid-workout and a relaunch: home with RESUME, "2/15 SETS", squat 135 LB.
- **Settings → PRIVACY POLICY** started an `ACTION_VIEW` intent for the policy URL and Chrome came to the front.
- **No network.** After all of the above, `dumpsys netstats detail` had no traffic entry for the app's uid (Chrome, which opened the policy page, had one). The app has no text fields, so the web view's autofill request that Sensible Stars found does not arise here.
- One console line at launch, from Capacitor's own injected script, not the app: "Error injecting safe area CSS: TypeError: Cannot read properties of null (reading 'style')". Nothing visibly follows from it: the layout is right.

**Only built, not run**
- **Signed release bundle.** `tools/release/android.sh` → `android/app/build/outputs/bundle/release/app-release.aab`, about 3.0 MB, signed with the upload key (`jarsigner -verify`: "jar verified"; `keytool -printcert -jarfile`: `CN=302 Comedy LLC, O=302 Comedy LLC, C=US` and the SHA-256 under "Store release"). Version 1.0.0 (1), min 24, target 36; four dex files and no `billingclient` in them. `bundletool` is not installed, so the bundle itself was not turned into APKs and installed: what ran in the emulator was the debug APK.
- **Unsigned iOS Release archive** (`CODE_SIGNING_ALLOWED=NO archive`, the first step of `tools/release/ios.sh`): `ios/App/build/App.xcarchive`.
- **Store screenshots and the feature graphic** are taken in headless Chromium from the dev server (not from a simulator or emulator): 1290×2796, 2064×2752, 1080×1920, 1440×2560 and 2160×3840.

**Not done, not verified**
- **No real iPhone, iPad or Android device has run the app.** Nothing has been uploaded to either store. No signed iOS export exists: the App Store Connect issuer id is not on this Mac, so `tools/release/ios.sh` and the `asc-*.mjs` scripts were not run.
- **Settings → PRIVACY POLICY on iOS** needs a real tap (iOS ignores `window.open` from a synthetic event), so it was not seen opening Safari. It is the same code path as the sibling apps', which went through review. **Tap it on a device or in the Simulator by hand before submitting.**
- **Haptics on iOS** (the Simulator has no Taptic engine, and the app's console output was not captured), **audio** on either platform (the rest bell, the results cheer), and **the pause on app switch** were not checked.
- **iPad landscape and rotation in the shell**: the simulator could not be rotated from the command line. The iPad was seen in portrait only.
- **No Android tablet**, real or emulated. The signed bundle has not been installed anywhere.
- **Whether the iOS app process holds network sockets** was not measured (the Android measurement above is the only one).
- The Device QA checklist below is otherwise unticked, and the performance table is empty.

**After the program rename (2026-12-20, same day, still 1.0.0 build 1)**

The built-in programs' display names changed to 5×5 LINEAR, ANGRY BOVINE, 4-WEEK WAVE and 4-WEEK WAVE + 5×10, and the wave scheme line now reads "WEEK 3: 5, 3, 1+". Ids and saves did not change. Everything above this note was seen under the earlier names.
- **Rebuilt:** the signed release bundle (`jarsigner -verify`: "jar verified", the same upload certificate SHA-256), the debug APK and the unsigned iOS Release archive. The bundled script in each holds the new names and none of the old ones.
- **Re-run:** `npm run build`, `test`, `lint` and `e2e`. The debug APK on the Android emulator: launch, PICK A PROGRAM, the five cards with the new names, none clipped, and the black window behind the cutout. The program cards, start weights, home and a week-3 wave workout were looked at in headless Chromium at 240 px wide. The store screenshots, feature graphic and Play icon were regenerated and came out byte-identical: none of them shows a program name.
- **Not re-run:** the rest of the Android run above (logging, Back, force-stop, privacy link, haptics, network) and all of the iOS Simulator run. An old save opening under the new names is covered by a unit test (`src/meta/index.test.ts`), not by a device.

## Device QA checklist (needs real phones)
Fill in per game. Mark what was checked on a real device, what only in an emulator, and what not at all.

- ☐ No scroll/zoom/selection (`touch-action:none` on the canvas; `overscroll-behavior:none` and `user-select:none` on the body).
- ☐ Scrolling lists (workout, history, program list, custom editor, lift picker) drag smoothly, and a drag never taps the row it started on.
- ☐ Auto-pause on app switch; no catch-up burst on return.
- ☐ Notch / Dynamic Island / home indicator: the header's back arrow and the bottom row (HISTORY, PROGRAM, SETTINGS; FINISH; HOME) clear of them.
- ☐ Audio unlocks on the first tap (iOS silent switch: Web Audio follows the ringer).
- ☐ Save survives an app kill.
- ☐ A 60-minute workout with the screen on between sets: battery and heat stay reasonable, the rest clock stays right.
- ☐ PWA install and offline launch on iOS Safari and Android Chrome.
- ☐ iPad: rotates, letterboxes, tap targets still ≥ 44 pt.

## Performance

Budget: 60 fps on a 2021 mid-range Android phone. The heaviest screens are the workout list while it scrolls and home with Brick typing. T07 removed the scaffold's `?debug` overlay and `?perf` hook; to measure, use the browser's Performance panel on the device (`chrome://inspect` on Android, Safari's Web Inspector on iOS).

| Scenario | Update avg / max | Render avg / max | FPS |
|---|---|---|---|
| *(fill in: the heaviest screens, on what hardware, at what throttle)* | | | |

If frame time exceeds 16 ms on a device, in order: cache each screen's static drawing (header, panels, text that doesn't change) to an offscreen canvas, and only then consider a WebGL `Renderer` behind `gfx/renderer.ts`.

## Store release

Publisher: 302 Comedy LLC (Apple team id in `.env.local`, never in a tracked file). Bundle id / application id: `com.comedy302.barbellbadger`, permanent once a build is uploaded.

**Secrets stay out of the repo.** `.env.local` (gitignored) holds `ASC_KEY_ID`, `ASC_ISSUER_ID` and `APPLE_TEAM_ID` (on this Mac only the team id is there); the App Store Connect API key is `~/.appstoreconnect/private_keys/AuthKey_<id>.p8`; the Android upload keystore lives outside the repo and its passwords are in `android/local.properties` (gitignored) as `RELEASE_*`. `tests/pwa.test.ts` → "holds no private values in any tracked file" fails if a team id, a keystore password or a stray address is committed.

**The Android upload key** was made on this Mac on 2026-12-20: `~/keystores/barbell-badger-upload.jks` (JKS, RSA 2048, alias `upload`, valid 10,000 days to 2054-05-07, `CN=302 Comedy LLC, O=302 Comedy LLC, C=US`), mode 600. Its store and key passwords are one random value, held only in `android/local.properties` (mode 600, gitignored) beside `sdk.dir`. **Neither file exists anywhere else: copy both off this Mac before the first upload.** Enrol in Play App Signing (Google holds the app signing key) so that a lost upload key can be reset by Google. The certificate's fingerprints are public, and Play shows the same ones under App integrity → Upload key certificate:

- SHA-256 `B3:0F:19:C5:27:74:99:4A:E2:9E:6E:06:FF:7C:F6:05:27:F7:11:A4:CA:C6:4D:A5:84:F2:71:55:CE:5E:D5:DC`
- SHA-1 `6E:02:6B:3F:47:32:FC:BE:10:2C:30:7A:E7:E4:18:7B:FF:B5:E0:15`

**Builds**
- Android: `tools/release/android.sh` → `android/app/build/outputs/bundle/release/app-release.aab` (signed when `RELEASE_*` are set). Check it with `jarsigner -verify` and `keytool -printcert -jarfile` from the JDK. A debug APK for the emulator: `cd android && JAVA_HOME=$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home ./gradlew assembleDebug`.
- iOS: `set -a; . ./.env.local; set +a; tools/release/ios.sh` archives, signs and uploads to TestFlight (`--no-upload` stops after the export). The app record has to exist in App Store Connect first.
- Bump `versionCode` (Android) and `CURRENT_PROJECT_VERSION` (iOS) for every upload; the marketing version comes from `package.json`.

**Listing**
- Copy, category, rating answers and review notes: `store/listing.md`. `node tools/release/asc-listing.mjs` pushes them to App Store Connect (safe to re-run; submits nothing).
- Screenshots: `npx vite --port 5141`, then `node tools/release/screenshots.mjs` writes `store/screenshots/{ios,ipad,android,android-tablet7,android-tablet10}` (gitignored; `SHOT_URL=http://localhost:<port>` for a server on another port, `SHOT_PLATFORM=ios` for one set, `SHOT_ONLY=results` for one shot). Its `SHOTS` list holds the five shots in `docs/design.md` → "Dev moments": each opens a crafted save (`?save=`) and, where needed, taps through `window.__scene` to the screen. `node tools/release/asc-screenshot-set.mjs ios APP_IPHONE_67` (and `ipad APP_IPAD_PRO_3GEN_129`) uploads a set; `asc-screenshot.mjs <file>` replaces one.
- Play feature graphic (1024×500) and store icon (512×512): `node tools/release/feature-graphic.mjs`, with the same dev server up and after the screenshots → `store/screenshots/feature-graphic.png` and `play-icon-512.png`.
- Privacy policy: `public/privacy.html`, served at `privacy.html` on GitHub Pages and linked from Settings in the app (App Review requires the in-app link).

**Store-side steps (need the accounts)**
`store/listing.md` → "The owner's click list" has both stores' steps in order, and every form's answers are in that file. Nothing has been uploaded.

## In-app purchases

The scaffold carries only the generic plumbing: `Platform.store` (`src/platform/platform.ts`), the native implementation (`src/platform/capacitor/store.ts`) and the dev fake (`src/platform/web/devStore.ts`). A game that sells or gates content ports these from `../captain-blastroid`:

| What | Port from |
|---|---|
| Which content a pack holds | `../captain-blastroid/src/content/packs.ts` (+ `packs.test.ts`) |
| Ownership: cached, refreshed from the store, never part of the save | `../captain-blastroid/src/meta/entitlements.ts` (+ `entitlements.test.ts`, `entitlements.paid.test.ts`) |
| Boot order (save → entitlements → enforce ownership) | `../captain-blastroid/src/scenes/BootScene.ts` |
| The store screen (get, buy, restore) | `../captain-blastroid/src/scenes/ExpansionScene.ts` |
| Dev flags `?dlc=0` (locked web build) and `?dlc=store` (fake store) | `../captain-blastroid/src/debug/flags.ts` |
| Web build without the paid content (`VITE_WEB_DLC=locked` in the Pages workflow) | `../captain-blastroid/.github/workflows/pages.yml` |
| Anonymous once-per-install milestone counts (optional) | `../captain-blastroid/src/meta/telemetry.ts`, `../captain-blastroid/tools/telemetry/supabase.sql` |

For a paid product: create a non-consumable with its `productId` on both stores, sign the Paid Apps agreement, and test buy / cancel / restore / refund with sandbox accounts.

## Known issues / follow-ups
- **iOS PWA:** Safari has no Screen Orientation lock, so landscape shows the letterboxed game; no `navigator.vibrate`, so haptics need the native app.
- **Capacitor logs "Error injecting safe area CSS" once at launch on Android** (its own script, web view 133). Harmless so far; look again after a Capacitor update.
- **`@types/node`** used by `tools/pwa/*.ts` and `vite.config.ts` is a transitive dev dependency (via `@capacitor/cli`). Add it explicitly if that ever changes.
- **The native `public/` folders** are gitignored build output. Always `npx cap sync` after `npm run build`.
