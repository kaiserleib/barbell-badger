import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import game from '../game.config.json';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { Rollup } from 'vite';
import { SWEATBAND } from '../src/art/brick.sprites';
import { BUILT_IN } from '../src/lift/programs';
import { ICON_BG, renderIcon, renderScene } from '../tools/pwa/icons';
import { entryFiles, STATIC_PRECACHE, WEB_ICONS } from '../tools/pwa/plugin';
import { encodePng, pngSize } from '../tools/pwa/png';

type Img = { w: number; data: Uint8ClampedArray };
const hexAt = (img: Img, x: number, y: number): string => {
  const i = (y * img.w + x) * 4;
  return `#${[0, 1, 2].map((c) => (img.data[i + c] ?? 0).toString(16).padStart(2, '0')).join('')}`;
};

describe('PWA icons', () => {
  it('icons have the requested size and are fully opaque (iOS shows alpha as black)', () => {
    for (const style of ['square', 'maskable'] as const) {
      for (const size of [32, 180, 192]) {
        const img = renderIcon(size, style);
        expect([img.w, img.h]).toEqual([size, size]);
        for (let i = 3; i < img.data.length; i += 4) expect(img.data[i]).toBe(255);
      }
    }
  });

  it('sits on the theme color', () => {
    expect(ICON_BG).toBe(game.themeColor);
    expect(hexAt(renderIcon(192, 'square'), 0, 0)).toBe(ICON_BG);
  });

  it('maskable art is the square art inset by 10% per side', () => {
    const square = renderScene(0);
    const mask = renderScene(8);
    expect(square.w / mask.w).toBe(0.8);
    // Sprite pixels land at the same place relative to the scene.
    for (const [x, y] of [
      [20, 16],
      [32, 44],
    ] as const) {
      expect(hexAt(mask, x + 8, y + 8)).toBe(hexAt(square, x, y));
      expect(hexAt(square, x, y)).not.toBe(ICON_BG);
    }
    // Nothing but backdrop in the corners a circular mask cuts off.
    expect(hexAt(mask, 2, 2)).toBe(ICON_BG);
  });

  it('maskable art stays inside the safe circle (40% of the size from the centre)', () => {
    const mask = renderScene(8);
    const r = mask.w * 0.4;
    for (let y = 0; y < mask.h; y++) {
      for (let x = 0; x < mask.w; x++) {
        if (Math.hypot(x + 0.5 - mask.w / 2, y + 0.5 - mask.h / 2) > r) {
          expect(hexAt(mask, x, y), `${x},${y}`).toBe(ICON_BG);
        }
      }
    }
  });

  it("Brick's sweatband still reads at favicon size", () => {
    const img = renderIcon(32, 'square');
    let red = 0;
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) if (hexAt(img, x, y) === SWEATBAND.base) red++;
    expect(red).toBeGreaterThanOrEqual(10);
  });

  it('integer scales stay crisp pixel art', () => {
    const scene = renderScene(0);
    const img = renderIcon(192, 'square');
    expect(hexAt(img, 3 * 20 + 2, 3 * 16 + 2)).toBe(hexAt(scene, 20, 16));
  });

  it('encodes a valid, deterministic PNG', () => {
    const img = renderIcon(48, 'square');
    const a = encodePng(img);
    expect(a.equals(encodePng(img))).toBe(true);
    expect(pngSize(a)).toEqual({ w: 48, h: 48 });
    // IDAT holds filter byte + RGBA rows.
    const len = a.readUInt32BE(33);
    expect(a.toString('ascii', 37, 41)).toBe('IDAT');
    const raw = inflateSync(a.subarray(41, 41 + len));
    expect(raw.length).toBe((48 * 4 + 1) * 48);
    expect([...raw.subarray(1, 5)]).toEqual([...img.data.subarray(0, 4)]);
  });
});

describe('identity', () => {
  it('package.json, capacitor.config.ts and game.config.json agree', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { name: string };
    const cap = readFileSync('capacitor.config.ts', 'utf8');
    expect(pkg.name).toBe(game.slug);
    expect(cap).toContain(`appId: '${game.bundleId}'`);
    expect(cap).toContain(`appName: '${game.name}'`);
    expect(cap).toContain(`backgroundColor: '${game.themeColor}'`);
    expect(game.site.endsWith(`/${game.slug}/`)).toBe(true);
  });

  it('holds no private values in any tracked file', () => {
    // The repository is public. The Apple team id lives in .env.local (APPLE_TEAM_ID),
    // the upload key's password in android/local.properties, and the one contact address
    // is on the privacy page.
    expect(Object.keys(game)).not.toContain('appleTeamId');
    const tracked = execSync('git ls-files', { encoding: 'utf8' })
      .split('\n')
      .filter((f) => f && f !== 'package-lock.json');
    expect(tracked.length).toBeGreaterThan(50);
    expect(tracked).not.toContain('.env.local');
    expect(tracked).not.toContain('android/local.properties');
    expect(tracked.filter((f) => /\.(jks|keystore|p8|p12|mobileprovision)$/.test(f))).toEqual([]);
    const address = /[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}\b/i;
    // An id written out beside the words, or assigned to one of the names it goes by.
    const teamId =
      /[Tt]eam[ _-]?[Ii][Dd]\W{1,4}[A-Z0-9]{10}\b|(DEVELOPMENT_TEAM|APPLE_TEAM_ID|teamID)\W{1,12}[A-Z0-9]{10}\b/;
    const password = /RELEASE_(STORE|KEY)_PASSWORD\s*=\s*\S/;
    // The patterns do catch the real thing (assembled here so this file stays clean).
    expect(address.test(['someone', 'example.com'].join('@'))).toBe(true);
    expect(teamId.test(`DEVELOPMENT_TEAM = ${'A1B2C'.repeat(2)};`)).toBe(true);
    expect(password.test(`RELEASE_STORE_${'PASSWORD'}=x`)).toBe(true);
    for (const file of tracked) {
      let text: string;
      try {
        text = readFileSync(file, 'utf8');
      } catch {
        continue; // deleted in the working tree
      }
      // An asset catalog names its retina images `AppIcon-512@2x.png`: not an address.
      const prose = text.replace(/@[23]x\.png/g, '');
      if (file !== 'public/privacy.html') expect(address.exec(prose)?.[0], file).toBeUndefined();
      expect(teamId.exec(text)?.[0], file).toBeUndefined();
      expect(password.exec(text)?.[0], file).toBeUndefined();
    }
  });
});

describe('the native projects', () => {
  const flat = (file: string): string => readFileSync(file, 'utf8').replace(/\s+/g, ' ');
  const version = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version;

  it('nothing in the app talks to a network', () => {
    const files = execSync('git ls-files src', { encoding: 'utf8' })
      .split('\n')
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));
    expect(files.length).toBeGreaterThan(80);
    const net = /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts/;
    for (const file of files) {
      let text: string;
      try {
        text = readFileSync(file, 'utf8');
      } catch {
        continue; // deleted in the working tree
      }
      expect(net.exec(text)?.[0], file).toBeUndefined();
    }
  });

  it('nothing is sold: the purchases plugin stays out of both shells', () => {
    const cap = readFileSync('capacitor.config.ts', 'utf8');
    expect(cap).toMatch(/includePlugins: \[[^\]]*\]/);
    expect(/includePlugins: \[([^\]]*)\]/.exec(cap)?.[1]).not.toMatch(/purchases/);
    expect(readFileSync('android/app/capacitor.build.gradle', 'utf8')).not.toMatch(/purchases/);
    expect(readFileSync('ios/App/CapApp-SPM/Package.swift', 'utf8')).not.toMatch(/purchases/i);
  });

  it('the release tools and the iOS project file the app under Health & Fitness', () => {
    const tool = readFileSync('tools/release/asc-listing.mjs', 'utf8');
    expect(tool).toContain("primaryCategory: cat('HEALTH_AND_FITNESS')");
    const plist = flat('ios/App/App/Info.plist');
    expect(plist).toContain('<string>public.app-category.healthcare-fitness</string>');
    expect(plist).toContain(`<key>CFBundleDisplayName</key> <string>${game.name}</string>`);
    expect(plist).toMatch(/<key>ITSAppUsesNonExemptEncryption<\/key> <false\/>/);
    expect(plist).toMatch(/<key>UIStatusBarHidden<\/key> <true\/>/);
    // No permissions, no HealthKit, and iPad may rotate and share the screen.
    expect(plist).not.toMatch(/UsageDescription|UIRequiresFullScreen|[Hh]ealth[Kk]it/);
    // Portrait only on iPhone; all four on iPad.
    expect(
      /<key>UISupportedInterfaceOrientations<\/key> <array>(.*?)<\/array>/.exec(plist)?.[1]?.trim(),
    ).toBe('<string>UIInterfaceOrientationPortrait</string>');
    expect(
      /<key>UISupportedInterfaceOrientations~ipad<\/key> <array>(.*?)<\/array>/
        .exec(plist)?.[1]
        ?.match(/<string>/g)?.length,
    ).toBe(4);
    const project = readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8');
    expect(project).toContain(`MARKETING_VERSION = ${version};`);
    expect(project).toContain(`PRODUCT_BUNDLE_IDENTIFIER = ${game.bundleId};`);
    expect(project).toContain('TARGETED_DEVICE_FAMILY = "1,2";');
    expect(project).toContain('PrivacyInfo.xcprivacy in Resources');
    expect(project).not.toMatch(/DEVELOPMENT_TEAM|HealthKit/);
    const privacy = flat('ios/App/App/PrivacyInfo.xcprivacy');
    expect(privacy).toMatch(/<key>NSPrivacyTracking<\/key> <false\/>/);
    expect(privacy).toMatch(/<key>NSPrivacyCollectedDataTypes<\/key> <array\/>/);
  });

  it('the Android project carries the same identity, and nothing it does not need', () => {
    const gradle = readFileSync('android/app/build.gradle', 'utf8');
    expect(gradle).toContain(`applicationId "${game.bundleId}"`);
    expect(gradle).toContain(`versionName "${version}"`);
    // Secrets come from local.properties or the environment, never from this file.
    expect(gradle).not.toMatch(/(storePassword|keyPassword)\s+['"]/);
    expect(readFileSync('android/app/src/main/res/values/strings.xml', 'utf8')).toContain(
      `<string name="app_name">${game.name}</string>`,
    );
    const manifest = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
    expect(manifest).toContain('android:screenOrientation="portrait"');
    // The log stays out of Google's cloud backup (public/privacy.html).
    expect(manifest).toContain('android:allowBackup="false"');
    // VIBRATE comes in from the haptics plugin's own manifest; nothing else is asked for.
    expect(manifest.match(/<uses-permission[^>]*>/g)).toEqual([
      '<uses-permission android:name="android.permission.INTERNET" />',
    ]);
    expect(manifest).not.toMatch(/health/i);
    // The strip beside a camera cutout is the window: black, like the page around the canvas.
    expect(readFileSync('android/app/src/main/res/values/colors.xml', 'utf8')).toContain(
      '<color name="windowBackground">#000000</color>',
    );
  });

  it('the privacy page says what the build does', () => {
    const page = flat('public/privacy.html');
    for (const phrase of [
      'no accounts, no sign-in, no ads, no analytics and no tracking',
      'saved on your device only',
      'RESET PROGRESS',
      "left out of Google's cloud backup",
      'ask for no permissions',
    ])
      expect(page, phrase).toContain(phrase);
    // The app has the button the page and the review notes name.
    expect(readFileSync('src/scenes/SettingsOverlay.ts', 'utf8')).toContain("'PRIVACY POLICY'");
  });
});

describe('PWA manifest', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as {
    name: string;
    description: string;
    start_url: string;
    scope: string;
    display: string;
    orientation: string;
    background_color: string;
    theme_color: string;
    icons: { src: string; sizes: string; purpose: string }[];
  };

  it('describes a portrait fullscreen app on the theme color', () => {
    expect(manifest.name).toBe(game.name);
    expect(manifest.description).toMatch(/workout log/);
    expect(manifest.display).toBe('fullscreen');
    expect(manifest.orientation).toBe('portrait');
    expect(manifest.background_color).toBe(game.themeColor);
    expect(manifest.theme_color).toBe(game.themeColor);
  });

  it('uses relative URLs so it works under any Pages path', () => {
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
    for (const path of STATIC_PRECACHE) expect(path).not.toMatch(/^\/|:\/\//);
  });

  it('every icon is generated at the declared size', () => {
    expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
    for (const icon of manifest.icons) {
      const def = WEB_ICONS[icon.src];
      expect(def, icon.src).toBeDefined();
      expect(icon.sizes).toBe(`${def?.size}x${def?.size}`);
      expect(def?.style).toBe(icon.purpose === 'maskable' ? 'maskable' : 'square');
    }
  });

  it('index.html links the manifest and icons with relative URLs', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).toContain('<link rel="manifest" href="manifest.webmanifest" />');
    expect(html).toContain('href="icons/apple-touch-icon.png"');
    expect(html).toContain(`<meta name="theme-color" content="${game.themeColor}" />`);
    expect(html).toContain(`<title>${game.name}</title>`);
  });
});

describe('offline app shell', () => {
  it('precaches the entry chunk, its static imports and CSS, not lazy or tool chunks', () => {
    const chunk = (fileName: string, name: string, isEntry: boolean, imports: string[]) => ({
      type: 'chunk',
      fileName,
      name,
      isEntry,
      imports,
      dynamicImports: [],
      viteMetadata: { importedCss: new Set(isEntry && name === 'main' ? ['assets/main.css'] : []) },
    });
    const bundle = {
      'assets/main.js': {
        ...chunk('assets/main.js', 'main', true, ['assets/flow.js']),
        dynamicImports: ['assets/capacitor.js'],
      },
      'assets/flow.js': chunk('assets/flow.js', 'flow', false, ['assets/audio.js']),
      'assets/audio.js': chunk('assets/audio.js', 'audio', false, []),
      'assets/capacitor.js': chunk('assets/capacitor.js', 'capacitor', false, []),
      'assets/gallery.js': chunk('assets/gallery.js', 'gallery', true, ['assets/flow.js']),
      'assets/main.css': { type: 'asset', fileName: 'assets/main.css' },
    } as unknown as Rollup.OutputBundle;
    expect(entryFiles(bundle, 'main')).toEqual([
      'assets/audio.js',
      'assets/flow.js',
      'assets/main.css',
      'assets/main.js',
    ]);
  });

  // Runs the real tools/pwa/sw.js against fake Cache Storage and fetch, since no browser
  // is available to check offline behaviour end to end.
  type Res = { body: string };
  type Handler = (event: Record<string, unknown>) => void;
  const SCOPE = 'https://example.test/app/';

  function worker(files: string[]) {
    const handlers = new Map<string, Handler>();
    const stores = new Map<string, Map<string, Res>>();
    let online = true;
    let claimed = false;
    const key = (r: string | { url: string }, ignoreSearch = false): string => {
      const u = new URL(typeof r === 'string' ? r : r.url, SCOPE);
      if (ignoreSearch) u.search = '';
      return u.href;
    };
    const fetch = (r: string | { url: string }): Promise<Res> =>
      online ? Promise.resolve({ body: `net:${key(r)}` }) : Promise.reject(new Error('offline'));
    const caches = {
      open: (name: string) => {
        const store = stores.get(name) ?? new Map<string, Res>();
        stores.set(name, store);
        return Promise.resolve({
          addAll: async (urls: string[]) => {
            for (const u of urls) store.set(key(u), { body: `cached:${key(u)}` });
          },
        });
      },
      keys: () => Promise.resolve([...stores.keys()]),
      delete: (name: string) => Promise.resolve(stores.delete(name)),
      match: (r: string | { url: string }, opts?: { ignoreSearch?: boolean }) => {
        for (const store of stores.values()) {
          const hit = store.get(key(r, opts?.ignoreSearch));
          if (hit) return Promise.resolve(hit);
        }
        return Promise.resolve(undefined);
      },
    };
    const self = {
      __PRECACHE: { version: 'v2', files },
      location: new URL(`${SCOPE}sw.js`),
      addEventListener: (type: string, fn: Handler) => handlers.set(type, fn),
      skipWaiting: () => Promise.resolve(),
      clients: { claim: () => ((claimed = true), Promise.resolve()) },
    };
    const Response = { error: () => ({ body: 'error' }) };
    new Function('self', 'caches', 'fetch', 'Response', readFileSync('tools/pwa/sw.js', 'utf8'))(
      self,
      caches,
      fetch,
      Response,
    );
    const run = async (type: string, extra: Record<string, unknown> = {}) => {
      let done: Promise<unknown> | undefined;
      let answer: Promise<Res> | undefined;
      handlers.get(type)?.({
        ...extra,
        waitUntil: (p: Promise<unknown>) => (done = p),
        respondWith: (p: Promise<Res>) => (answer = p),
      });
      await done;
      return answer;
    };
    const get = (url: string, mode = 'no-cors', method = 'GET') =>
      run('fetch', { request: { url: new URL(url, SCOPE).href, mode, method } });
    return {
      stores,
      run,
      get,
      goOffline: () => (online = false),
      claimed: () => claimed,
    };
  }

  it('installs the shell, drops stale caches and launches offline', async () => {
    const sw = worker(['./', 'index.html', 'assets/main-abc.js']);
    sw.stores.set('barbell-badger-v1', new Map());
    sw.stores.set('someone-else', new Map());
    await sw.run('install');
    await sw.run('activate');
    expect([...sw.stores.keys()].sort()).toEqual(['barbell-badger-v2', 'someone-else']);
    expect(sw.claimed()).toBe(true);

    sw.goOffline();
    const shell = `cached:${SCOPE}index.html`;
    expect(await sw.get('./?save=all&mute', 'navigate')).toEqual({ body: shell });
    expect(await sw.get('index.html', 'navigate')).toEqual({ body: shell });
    expect(await sw.get('assets/main-abc.js')).toEqual({
      body: `cached:${SCOPE}assets/main-abc.js`,
    });
    // Not ours to answer: other origins and writes go straight to the network.
    expect(await sw.get('https://elsewhere.test/x.js')).toBeUndefined();
    expect(await sw.get('index.html', 'no-cors', 'POST')).toBeUndefined();
  });

  it('serves the network first for other pages, falling back to the shell offline', async () => {
    const sw = worker(['./', 'index.html']);
    await sw.run('install');
    expect(await sw.get('privacy.html', 'navigate')).toEqual({ body: `net:${SCOPE}privacy.html` });
    sw.goOffline();
    expect(await sw.get('privacy.html', 'navigate')).toEqual({ body: `cached:${SCOPE}index.html` });
  });
});

describe('store listing', () => {
  const md = readFileSync('store/listing.md', 'utf8');
  const sections = [...md.matchAll(/^## (.+?) \[(\d+)\]\n([\s\S]*?)(?=^## |(?![\s\S]))/gm)];

  it('fits every field in its store limit and leaves no template blanks', () => {
    expect(sections.length).toBeGreaterThanOrEqual(6);
    for (const [, title, limit, body] of sections) {
      const text = (body ?? '').trim();
      expect(text.length, title).toBeGreaterThan(0);
      expect([...text].length, title).toBeLessThanOrEqual(Number(limit));
    }
    expect(md).not.toMatch(/\*…\*|Fill-in template/);
    expect(md).not.toMatch(/arcade/i);
  });

  it('keywords are comma separated with no spaces', () => {
    const kw = sections.find(([, title]) => title?.startsWith('Keywords'))?.[3]?.trim() ?? '';
    expect(kw).toMatch(/^[^\s,]+(,[^\s,]+)+$/);
  });

  it('uses no third-party program names, in the listing or on the program cards', () => {
    const banned = /madcow|5\/3\/1|531|stronglifts|wendler/i;
    expect(md).not.toMatch(banned);
    for (const p of BUILT_IN) expect(`${p.name} ${p.blurb}`, p.id).not.toMatch(banned);
  });

  it('names the app as game.config.json does', () => {
    expect(sections.find(([, title]) => title === 'Name')?.[3]?.trim()).toBe(game.name);
  });
});
