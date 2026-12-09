import { expect, type CDPSession, type Page } from '@playwright/test';

// Everything here goes through the dev-only hook `window.__scene` (src/main.ts,
// docs/tech-stack.md → "Dev hooks"), so taps land on real item rects instead of hard-coded
// coordinates. Item rects are in buffer px with the CSS-px centre to tap (`cssX`, `cssY`).

export interface Point {
  x: number;
  y: number;
}

export interface Item {
  id: string;
  /** Buffer px. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** CSS px of the centre, to tap. */
  cssX: number;
  cssY: number;
}

interface SceneHook {
  name(): string;
  depth(): number;
  items(): Item[];
  streak(): number;
}

/** Console errors and uncaught exceptions; assert it is empty at the end of a test. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  return errors;
}

export function sceneName(page: Page): Promise<string | undefined> {
  return page.evaluate(() => (window as unknown as { __scene?: SceneHook }).__scene?.name());
}

export async function waitForScene(page: Page, name: string, timeout = 15_000): Promise<void> {
  await expect.poll(() => sceneName(page), { timeout, message: name }).toBe(name);
}

/** The top scene's items, or [] when `scene` isn't on top. */
export function items(page: Page, scene: string): Promise<Item[]> {
  return page.evaluate((scene) => {
    const s = (window as unknown as { __scene?: SceneHook }).__scene;
    return s && s.name() === scene ? s.items() : [];
  }, scene);
}

export function streak(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __scene: SceneHook }).__scene.streak());
}

/** Waits for `scene` to be on top with item `id` laid out, and returns it. */
export async function findItem(page: Page, scene: string, id: string): Promise<Item> {
  let found: Item | undefined;
  await expect
    .poll(
      async () => {
        found = (await items(page, scene)).find((i) => i.id === id);
        return found !== undefined;
      },
      { timeout: 15_000, message: `${scene} item "${id}"` },
    )
    .toBe(true);
  return found as Item;
}

/** Waits for `scene` to be on top with item `id` laid out, then taps the item's centre. */
export async function tapItem(page: Page, scene: string, id: string): Promise<void> {
  const it = await findItem(page, scene, id);
  // Scene changes run from update(); give the new screen a frame or two to settle.
  await page.waitForTimeout(150);
  await page.touchscreen.tap(it.cssX, it.cssY);
}

/** CSS px per buffer px, and the CSS px of the buffer's origin, from two items' centres. */
export function cssFrame(a: Item, b: Item): { scale: number; x0: number; y0: number } {
  const scale = (b.cssY - a.cssY) / (b.y + b.h / 2 - (a.y + a.h / 2));
  return {
    scale,
    x0: a.cssX - (a.x + a.w / 2) * scale,
    y0: a.cssY - (a.y + a.h / 2) * scale,
  };
}

/**
 * The workout's list runs from the header (buffer y 30) to the footer (76 px above the bottom,
 * whose FINISH button sits 34 px above it). Drags the list with a finger until circle or
 * weight button `id` is inside it, then taps it.
 */
export async function tapInWorkout(page: Page, finger: Finger, id: string): Promise<void> {
  for (let n = 0; n < 20; n++) {
    const list = await items(page, 'WorkoutScene');
    const it = list.find((i) => i.id === id);
    const back = list.find((i) => i.id === 'back');
    const finish = list.find((i) => i.id === 'finish');
    if (!it || !back || !finish) throw new Error(`workout item "${id}" missing`);
    const top = 34;
    const bottom = finish.y + 34 - 76 - 4;
    if (it.y >= top && it.y + it.h <= bottom) {
      await page.touchscreen.tap(it.cssX, it.cssY);
      return;
    }
    const f = cssFrame(back, finish);
    const dy = it.y < top ? top - it.y + 10 : bottom - (it.y + it.h) - 10;
    const startY = dy < 0 ? bottom - 10 : top + 10;
    await finger.drag(
      { x: f.x0 + 120 * f.scale, y: f.y0 + startY * f.scale },
      { x: 0, y: dy * f.scale },
    );
    await page.waitForTimeout(50);
  }
  throw new Error(`could not scroll "${id}" into view`);
}

/** One finger on the screen, for drags (Playwright's touchscreen only taps). */
export class Finger {
  private constructor(private readonly cdp: CDPSession) {}

  static async on(page: Page): Promise<Finger> {
    return new Finger(await page.context().newCDPSession(page));
  }

  private send(type: 'touchStart' | 'touchMove' | 'touchEnd', p: Point | null): Promise<unknown> {
    return this.cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: p ? [{ x: p.x, y: p.y, id: 1, radiusX: 4, radiusY: 4, force: 1 }] : [],
    });
  }

  /** Presses at `from`, moves by `by` in a few steps, and lifts. */
  async drag(from: Point, by: Point, steps = 6): Promise<void> {
    await this.send('touchStart', from);
    for (let i = 1; i <= steps; i++) {
      await this.send('touchMove', {
        x: from.x + (by.x * i) / steps,
        y: from.y + (by.y * i) / steps,
      });
    }
    await this.send('touchEnd', null);
  }
}
