// Store screenshots from the dev server: `npx vite --port 5141` then
// `node tools/release/screenshots.mjs [outDir]` (SHOT_URL names another server). The `?save=` crafted saves and the
// `window.__scene` hook only exist in dev builds, which is why this doesn't run against
// `dist/`. The shots are the five in docs/design.md → "Dev moments".
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import process from 'node:process';

const BASE = process.env.SHOT_URL ?? 'http://localhost:5141';
const OUT = process.argv[2] ?? 'store/screenshots';

// One set per store slot. The app scales in whole device pixels, so a set's look depends
// only on its pixel size: the tablet sets are larger, not just relabelled.
const SIZES = {
  // App Store 6.9" (1290x2796).
  ios: { width: 430, height: 932 },
  // Play phone (1080x1920). Play wants 9:16 or 16:9, each side 320 to 3840 px, 2 to 8 shots.
  android: { width: 360, height: 640 },
  // Play 7-inch tablet (1440x2560) and 10-inch tablet (2160x3840): 9:16, each side
  // 1080 to 7680 px. Play asks for both before it lists the app as fit for tablets.
  'android-tablet7': { width: 720, height: 1280, scale: 2 },
  'android-tablet10': { width: 1080, height: 1920, scale: 2 },
  // App Store 13" iPad (2064x2752).
  ipad: { width: 1032, height: 1376, scale: 2 },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The top scene's name and items, through the dev hook. */
function scene(page) {
  return page.evaluate(() => ({ name: window.__scene.name(), items: window.__scene.items() }));
}

async function waitFor(page, name) {
  await page.waitForFunction((n) => window.__scene?.name() === n, name, { timeout: 15_000 });
  await sleep(150);
}

async function tap(page, name, id) {
  await waitFor(page, name);
  const it = (await scene(page)).items.find((i) => i.id === id);
  if (!it) throw new Error(`${name} has no item "${id}"`);
  await page.touchscreen.tap(it.cssX, it.cssY);
}

/**
 * Marks every set of the workout on screen as made, a tap per circle, dragging the list
 * (CDP touch events: Playwright's touchscreen only taps) when a circle is under the footer.
 */
async function markEverySet(page) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, p) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: p ? [{ x: p.x, y: p.y, id: 1, radiusX: 4, radiusY: 4, force: 1 }] : [],
    });
  await waitFor(page, 'WorkoutScene');
  // A tap on a set already marked takes a rep off it, so those are left alone.
  const marked = await page.evaluate(async () => {
    const { getSave } = await import('/src/meta/index.ts');
    const lifts = getSave().progress.workout?.lifts ?? [];
    return lifts.flatMap((l, li) =>
      l.sets.flatMap((set, si) => (set.done >= 0 ? [`s${li}_${si}`] : [])),
    );
  });
  const ids = (await scene(page)).items
    .map((i) => i.id)
    .filter((id) => /^s\d+_\d+$/.test(id) && !marked.includes(id));
  for (const id of ids) {
    for (let n = 0; n < 20; n++) {
      const list = (await scene(page)).items;
      const it = list.find((i) => i.id === id);
      const back = list.find((i) => i.id === 'back');
      const fin = list.find((i) => i.id === 'finish');
      // The list runs from the header (y 30) to the footer (76 px above the bottom).
      const top = 34;
      const bottom = fin.y + 34 - 76 - 4;
      if (it.y >= top && it.y + it.h <= bottom) {
        await page.touchscreen.tap(it.cssX, it.cssY);
        break;
      }
      const scale = (fin.cssY - back.cssY) / (fin.y + fin.h / 2 - (back.y + back.h / 2));
      const x0 = back.cssX - (back.x + back.w / 2) * scale;
      const y0 = back.cssY - (back.y + back.h / 2) * scale;
      const dy = it.y < top ? top - it.y + 10 : bottom - (it.y + it.h) - 10;
      const from = { x: x0 + 120 * scale, y: y0 + (dy < 0 ? bottom - 10 : top + 10) * scale };
      await touch('touchStart', from);
      for (let i = 1; i <= 6; i++) {
        await touch('touchMove', { x: from.x, y: from.y + (dy * scale * i) / 6 });
      }
      await touch('touchEnd', null);
      await sleep(50);
    }
  }
}

/**
 * [name, crafted save, steps from home to the screen]. Each shot waits for its screen and
 * then long enough for Brick to finish typing (and, on results, the streak to count up).
 */
const SHOTS = [
  ['1-home', 'all', async () => {}],
  [
    '2-workout',
    'lifting',
    async (page) => {
      await tap(page, 'HomeScene', 'start');
      await waitFor(page, 'WorkoutScene');
    },
  ],
  [
    '3-results',
    'lifting',
    async (page) => {
      await tap(page, 'HomeScene', 'start');
      await markEverySet(page);
      await tap(page, 'WorkoutScene', 'finish');
      await waitFor(page, 'ResultsScene');
    },
  ],
  [
    '4-history',
    'all',
    async (page) => {
      await tap(page, 'HomeScene', 'history');
      await waitFor(page, 'HistoryScene');
    },
  ],
  ['5-asleep', 'asleep', async () => {}],
];

const browser = await chromium.launch();
for (const [platform, { scale = 3, ...viewport }] of Object.entries(SIZES)) {
  // SHOT_PLATFORM=ipad retakes one platform's set.
  if (process.env.SHOT_PLATFORM && platform !== process.env.SHOT_PLATFORM) continue;
  mkdirSync(`${OUT}/${platform}`, { recursive: true });
  for (const [name, save, steps] of SHOTS) {
    // SHOT_ONLY=history retakes just the shots whose name contains it.
    if (process.env.SHOT_ONLY && !name.includes(process.env.SHOT_ONLY)) continue;
    const ctx = await browser.newContext({
      viewport,
      deviceScaleFactor: scale,
      hasTouch: true,
      isMobile: true,
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.error('page error:', e.message));
    await page.goto(`${BASE}/?mute&save=${save}`);
    await waitFor(page, 'HomeScene');
    await steps(page);
    await sleep(2500);
    await page.screenshot({ path: `${OUT}/${platform}/${name}.png` });
    console.log(platform, name);
    await ctx.close();
  }
}
await browser.close();
