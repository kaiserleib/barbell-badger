// Composes the Play Store feature graphic (1024×500, PNG without alpha) and copies the
// 512×512 store icon beside it. Needs the dev server and the Play phone screenshots:
//   npx vite --port 5141
//   node tools/release/screenshots.mjs        (or SHOT_PLATFORM=android)
//   node tools/release/feature-graphic.mjs
// The picture: Brick flexing, the logo, and two screens of the app. The name is the only
// text besides the screens' own, and nothing touches an edge (Play crops the graphic's
// edges in some placements).
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { chromium } from '@playwright/test';

const BASE = process.env.SHOT_URL ?? 'http://localhost:5141';
const OUT_DIR = new URL('../../store/screenshots/', import.meta.url);
const out = new URL('feature-graphic.png', OUT_DIR).pathname;
const iconOut = new URL('play-icon-512.png', OUT_DIR).pathname;

// Inlined: a page made with setContent may not load file: URLs.
const shot = (name) =>
  `data:image/png;base64,${readFileSync(new URL(`android/${name}.png`, OUT_DIR)).toString('base64')}`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 500 } });
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.goto(`${BASE}/?mute`);

// The logo and Brick are drawn by the app's own code, not cut out of a screenshot.
const art = await page.evaluate(async () => {
  await import('/src/art/index.ts');
  const { logoCanvas } = await import('/src/ui/logo.ts');
  const { getCompiled } = await import('/src/gfx/spriteCache.ts');
  const b = getCompiled('brick_flex');
  const frame = document.createElement('canvas');
  frame.width = b.w;
  frame.height = b.h;
  frame.getContext('2d').drawImage(b.sheet, 0, 0);
  const logo = logoCanvas();
  return {
    logo: { url: logo.toDataURL(), w: logo.width, h: logo.height },
    brick: { url: frame.toDataURL(), w: b.w, h: b.h },
  };
});

// Stars from a fixed seed, so the graphic is the same on every run.
let seed = 302;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
const stars = Array.from({ length: 90 }, () => {
  const color = ['#ffffff', '#7b2fd0', '#7b2fd0', '#4a1a8a'][Math.floor(rand() * 4)];
  const x = Math.floor(rand() * 256) * 4;
  const y = Math.floor(rand() * 125) * 4;
  return `<i style="left:${x}px;top:${y}px;background:${color}"></i>`;
}).join('');

const LOGO_K = 2;
const BRICK_K = 5;
// The phones show the top of a 1080×1920 shot at one graphic px per logical px (the shot
// draws 4 device px a pixel, with a 60 px bar each side), so the pixel font stays crisp.
const PHONE_W = 240;
const PHONE_H = 330;
const SHOT_K = 4;
const SHOT_BAR = 60;
const html = `<!doctype html><style>
  * { margin: 0; image-rendering: pixelated; }
  body { width: 1024px; height: 500px; overflow: hidden; position: relative; background: #0d0221; }
  i { position: absolute; width: 4px; height: 4px; }
  .left { position: absolute; left: 24px; top: 0; width: 440px; height: 500px; display: flex;
          flex-direction: column; align-items: center; justify-content: center; gap: 28px; }
  .phone { position: absolute; width: ${PHONE_W}px; height: ${PHONE_H}px; border: 4px solid #7b2fd0;
           background-size: ${1080 / SHOT_K}px auto; background-position: ${-SHOT_BAR / SHOT_K}px 0;
           background-color: #0d0221; box-shadow: 8px 8px 0 #05010f; }
  .a { left: 484px; top: 104px; }
  .b { left: 748px; top: 58px; }
</style>${stars}
<div class="left">
  <img src="${art.brick.url}" width="${art.brick.w * BRICK_K}" height="${art.brick.h * BRICK_K}">
  <img src="${art.logo.url}" width="${art.logo.w * LOGO_K}" height="${art.logo.h * LOGO_K}">
</div>
<div class="phone a" style="background-image:url(${shot('2-workout')})"></div>
<div class="phone b" style="background-image:url(${shot('3-results')})"></div>`;

await page.setContent(html);
await page.waitForTimeout(500);
// The default screenshot is opaque: Play wants a 24-bit PNG with no alpha.
await page.screenshot({ path: out });
console.log(out);

// The store icon is the PWA's 512 px icon, from the same generator as the launcher icons.
const icon = await page.request.get(`${BASE}/icons/icon-512.png`);
if (!icon.ok()) throw new Error(`icon-512.png: HTTP ${icon.status()}`);
writeFileSync(iconOut, await icon.body());
console.log(iconOut);
await browser.close();
