// Whole sessions through the real scenes and the real router, headless. There is no browser
// in the environment this app is built in, so this stands in for the e2e smoke test
// (e2e/smoke.spec.ts walks the same paths in Chromium) and checks what a browser would show:
// every screen is reached by taps alone, and every item and line of text fits at 400 and 520.
// Scenes draw into a renderer that records text, and into a fake canvas that records images.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Scene, ScenePointer } from '../engine/scene';
import { SceneManager } from '../engine/scene';
import { glyphFor, getFont, measure, type FontId } from '../gfx/font';
import type { Renderer } from '../gfx/renderer';
import { BUILT_IN, CUSTOM_ID, newSlot, type CustomProgram } from '../lift';
import {
  attendanceNow,
  chooseProgram,
  getSave,
  programById,
  resetSaveForTests,
  setNextDay,
  updateCustom,
  useMemorySave,
} from '../meta';
import { debugSave, MenuScene, type MenuItem } from '../ui';
import type { Scroller } from './common';
import { flow, initFlow } from './flow';
import { footerTop, LIST_TOP } from './workoutView';

// Big text (titles, the streak, the weight) is drawn from cached canvases, not through
// `r.text`; wrap it so the test can read and measure it too.
const big = vi.hoisted(() => ({ drawn: [] as { str: string; cx: number; scale: number }[] }));
vi.mock('../ui', async (importOriginal) => {
  const ui = await importOriginal<typeof import('../ui')>();
  return {
    ...ui,
    drawBigText: (...a: Parameters<typeof ui.drawBigText>): void => {
      big.drawn.push({ str: a[1], cx: a[2], scale: a[4] });
      ui.drawBigText(...a);
    },
  };
});

const W = 240;

// --- A canvas that draws nothing ------------------------------------------------------------

const noop = (): void => {};
function fakeContext(): CanvasRenderingContext2D {
  const t: Record<string | symbol, unknown> = {
    createImageData: (w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(w * h * 4),
    }),
    getImageData: (_x: number, _y: number, w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(w * h * 4),
    }),
    measureText: () => ({ width: 0 }),
  };
  return new Proxy(t, {
    get: (o, k) => (k in o ? o[k] : noop),
    set: (o, k, v) => {
      o[k] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

const realDocument = (globalThis as { document?: unknown }).document;
beforeAll(() => {
  (globalThis as { document?: unknown }).document = {
    createElement: () => {
      const c = { width: 0, height: 0, getContext: () => ctx };
      const ctx = fakeContext();
      return c;
    },
  };
});
afterAll(() => {
  (globalThis as { document?: unknown }).document = realDocument;
});

// --- The phone ------------------------------------------------------------------------------

interface Drawn {
  str: string;
  x: number;
  y: number;
  align: string;
  font: FontId;
}

/** A screen `h` px tall driven through flow, as main.ts does, by taps and keys. */
class Phone {
  readonly sm = new SceneManager();
  texts: Drawn[] = [];
  /** What didn't fit or couldn't be drawn, with the scene it happened on. */
  readonly problems = new Set<string>();
  /** Every scene that was on top at some frame. */
  readonly seen = new Set<string>();
  private readonly r: Renderer;

  constructor(readonly h: number) {
    initFlow(this.sm);
    const texts = (): Drawn[] => this.texts;
    this.r = {
      width: W,
      height: h,
      offsetY: 0,
      shakeX: 0,
      shakeY: 0,
      ctx: fakeContext(),
      rect: noop,
      circle: noop,
      sprite: noop,
      text: (str: string, x: number, y: number, o: { align?: string; font?: FontId } = {}) => {
        texts().push({ str, x, y, align: o.align ?? 'left', font: o.font ?? 'ui' });
      },
    } as unknown as Renderer;
  }

  get top(): Scene | undefined {
    return this.sm.top;
  }

  name(): string {
    return this.top?.constructor.name ?? '';
  }

  items(): readonly MenuItem[] {
    const t = this.top;
    return t instanceof MenuScene ? t.menuItems() : [];
  }

  item(id: string): MenuItem {
    const it = this.items().find((i) => i.id === id);
    if (!it) throw new Error(`${this.name()} has no item "${id}"`);
    return it;
  }

  /** Every string drawn on the last frame, big text included. */
  shown(): string[] {
    return [...this.texts.map((t) => t.str), ...this.bigs.map((b) => b.str)];
  }

  private bigs: { str: string; cx: number; scale: number }[] = [];

  frames(n = 1): void {
    for (let i = 0; i < n; i++) {
      this.sm.update(1 / 60);
      this.texts = [];
      big.drawn.length = 0;
      this.sm.render(this.r, 1);
      this.bigs = [...big.drawn];
      this.seen.add(this.name());
      this.check();
    }
  }

  seconds(s: number): void {
    this.frames(Math.round(s * 60));
  }

  /** Runs frames until `name` is on top (scene changes land on the next update). */
  until(name: string, max = 30): void {
    for (let i = 0; i < max && this.name() !== name; i++) this.frames();
    expect(this.name(), `waiting for ${name}`).toBe(name);
  }

  pointer(type: ScenePointer['type'], x: number, y: number): void {
    this.sm.pointer({ type, id: 1, pointerType: 'touch', x, y });
  }

  /** Taps the centre of item `id`, scrolling a workout's list first if it is out of view. */
  tap(id: string): void {
    this.frames();
    if (this.name() === 'WorkoutScene' && /^(s\d+_\d+|w\d+)$/.test(id)) this.revealInWorkout(id);
    const it = this.item(id);
    const x = it.x + it.w / 2;
    const y = it.y + it.h / 2;
    this.pointer('down', x, y);
    this.pointer('up', x, y);
    this.frames(2);
  }

  /** The down arrow. */
  down(): void {
    const t = this.top;
    if (t instanceof MenuScene) t.onUi({ kind: 'nav', dx: 0, dy: 1 });
  }

  key(kind: 'confirm' | 'pause'): void {
    const t = this.top;
    if (t instanceof MenuScene) t.onUi({ kind });
    this.frames(2);
  }

  /** Drags the workout list (as a thumb would) until the item sits inside it. */
  private revealInWorkout(id: string): void {
    const top = LIST_TOP + 4;
    const bottom = footerTop(this.h) - 4;
    for (let n = 0; n < 20; n++) {
      const it = this.item(id);
      if (it.y >= top && it.y + it.h <= bottom) return;
      const dy = it.y < top ? top - it.y + 10 : bottom - (it.y + it.h) - 10;
      const y0 = dy < 0 ? bottom - 10 : top + 10;
      this.pointer('down', 120, y0);
      this.pointer('move', 120, y0 + dy / 2);
      this.pointer('move', 120, y0 + dy);
      this.pointer('up', 120, y0 + dy);
      this.frames();
    }
    throw new Error(`could not scroll ${id} into view`);
  }

  private problem(s: string): void {
    this.problems.add(`${this.name()} h${this.h}: ${s}`);
  }

  /** Text inside the width and drawable; items on screen, or in a list that scrolls. */
  private check(): void {
    for (const t of this.texts) {
      const f = getFont(t.font);
      for (const ch of t.str) {
        const code = ch.charCodeAt(0);
        if (code !== 10 && ch !== '?' && glyphFor(f, code) === f.fallback)
          this.problem(`"${ch}" has no glyph in the ${t.font} font ("${t.str}")`);
      }
      const w = measure(t.str, t.font);
      const left = t.align === 'center' ? t.x - w / 2 : t.align === 'right' ? t.x - w : t.x;
      if (left < 0 || left + w > W) this.problem(`text "${t.str}" runs off the side`);
    }
    for (const b of this.bigs) {
      const w = measure(b.str) * b.scale + 2;
      if (b.cx - w / 2 < 0 || b.cx + w / 2 > W) this.problem(`title "${b.str}" runs off the side`);
    }
    const t = this.top;
    const scroll = (t as unknown as { scroll?: Scroller } | undefined)?.scroll;
    const scrolls = !!scroll && scroll.max > 0;
    // A screen alone whose list doesn't scroll draws everything inside the buffer's height.
    if (this.sm.depth === 1 && !scrolls) {
      for (const tx of this.texts) {
        if (tx.y < 0 || tx.y + getFont(tx.font).cellH > this.h)
          this.problem(`text "${tx.str}" at y ${tx.y} is off screen`);
      }
    }
    for (const it of this.items()) {
      if (it.x < 0 || it.x + it.w > W) this.problem(`item ${it.id} runs off the side`);
      if (!scrolls && (it.y < 0 || it.y + it.h > this.h)) this.problem(`item ${it.id} off screen`);
      // By design, set circles shrink with the set count (15–30 px) and the workout's weight
      // buttons are 18 px tall; the hit test grows both to 44 CSS px.
      if (it.h < 22 && !/^(s\d+_\d+|w\d+)$/.test(it.id))
        this.problem(`item ${it.id} is ${it.h} px tall`);
    }
  }
}

/** Boots as main.ts does, on a crafted save (`?save=`). BootScene loads the save in a promise. */
async function boot(save: Parameters<typeof debugSave>[0], h: number): Promise<Phone> {
  resetSaveForTests();
  useMemorySave(debugSave(save));
  const p = new Phone(h);
  flow.boot();
  await new Promise((resolve) => setTimeout(resolve, 0));
  p.until('HomeScene');
  p.frames(10);
  return p;
}

/** Marks every set of the workout on screen as made: one tap per circle. */
function markEverySet(p: Phone): void {
  const w = getSave().progress.workout;
  if (!w) throw new Error('no workout in progress');
  w.lifts.forEach((l, i) => l.sets.forEach((_, j) => p.tap(`s${i}_${j}`)));
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation((...a) => {
    throw new Error(`console.error: ${a.join(' ')}`);
  });
});

describe.each([400, 520])('a full session at h %i', (h) => {
  it('goes from a fresh install to a logged workout, a streak of 1 and a history row', async () => {
    const p = await boot('fresh', h);
    expect(p.shown()).toContain('NO PROGRAM YET');
    expect(p.shown()).toContain('PICK A PROGRAM');

    p.tap('start');
    p.until('ProgramScene');
    p.tap('p:5x5');
    p.until('StartWeightsScene');
    expect(p.shown()).toContain('START');
    p.tap('start');
    p.until('HomeScene');
    expect(getSave().progress.program).toBe('5x5');
    expect(p.shown()).toContain('WORKOUT A');

    p.tap('start');
    p.until('WorkoutScene');
    expect(getSave().progress.workout?.lifts.map((l) => l.lift)).toEqual(['squat', 'bench', 'row']);
    markEverySet(p);
    const w = getSave().progress.workout;
    expect(w?.lifts.every((l) => l.sets.every((s) => s.done === s.reps))).toBe(true);
    expect(w?.restFrom).toBeGreaterThan(0);

    // Every set marked: FINISH goes straight to results, with no question.
    p.tap('finish');
    p.until('ResultsScene');
    p.seconds(3);
    expect(p.shown()).toContain('DONE!');
    expect(p.shown()).toContain('NEXT TIME');
    expect(p.shown()).toContain('SQUAT');
    expect(p.shown()).toContain('45 → 50 LB');
    // The streak counts up to 1 at scale 3.
    expect(p.shown()).toContain('1');

    p.tap('home');
    p.until('HomeScene');
    p.frames(5);
    expect(getSave().stats.workouts).toBe(1);
    expect(getSave().progress.workout).toBeNull();
    expect(attendanceNow().streak).toBe(1);
    expect(p.shown()).toContain('STREAK');
    expect(p.shown()).toContain('WORKOUT B');

    p.tap('history');
    p.until('HistoryScene');
    const entry = getSave().progress.history[0];
    expect(entry).toBeDefined();
    p.tap(`e${entry?.at}`);
    p.until('EntryOverlay');
    expect(p.shown()).toContain('WORKOUT A');
    expect(p.shown()).toContain('NEXT TIME');
    expect(p.shown()).toContain('45 → 50 LB');
    p.tap('close');
    p.until('HistoryScene');
    p.key('pause');
    p.until('HomeScene');

    expect([...p.problems]).toEqual([]);
  });

  it('resumes a workout in progress, finishes it with sets empty, and lists it first', async () => {
    const p = await boot('lifting', h);
    const before = getSave().progress.history.length;
    expect(p.shown()).toContain('RESUME');
    p.tap('start');
    p.until('WorkoutScene');
    // Two sets marked in the crafted save; the rest are left empty.
    p.tap('finish');
    p.until('ConfirmOverlay');
    expect(p.shown()).toContain('FINISH?');
    expect(p.shown().some((s) => /^\d+ SETS NOT MARKED\.$/.test(s))).toBe(true);
    p.tap('yes');
    p.until('ResultsScene');
    p.seconds(2);
    expect(p.shown()).toContain('SKIPPED');
    p.tap('home');
    p.until('HomeScene');
    expect(getSave().progress.history.length).toBe(before + 1);
    expect(getSave().progress.workout).toBeNull();

    p.tap('history');
    p.until('HistoryScene');
    const newest = getSave().progress.history[before];
    expect(p.items()[1]?.id).toBe(`e${newest?.at}`);
    // Scroll to the oldest row by keyboard, then open and delete it.
    const n = getSave().progress.history.length;
    for (let i = 1; i < n; i++) p.down();
    p.frames();
    const oldest = getSave().progress.history[0];
    p.tap(`e${oldest?.at}`);
    p.until('EntryOverlay');
    p.tap('delete');
    p.until('ConfirmOverlay');
    expect(p.shown()).toContain('DELETE?');
    p.tap('yes');
    p.until('HistoryScene');
    expect(getSave().progress.history.length).toBe(before);
    expect(getSave().progress.history.some((e) => e.at === oldest?.at)).toBe(false);

    expect([...p.problems]).toEqual([]);
  });

  it('builds a custom routine, starts it and opens its workout', async () => {
    const p = await boot('fresh', h);
    p.tap('programs');
    p.until('ProgramScene');
    p.tap('custom');
    p.until('CustomScene');
    expect(p.shown()).toContain('SAVE');
    // A lift added to the first day from the picker, then edited.
    p.tap('add0');
    p.until('LiftPickerOverlay');
    expect(p.shown()).toContain('BARBELL');
    p.tap('deadlift');
    p.until('CustomScene');
    const day = getSave().progress.custom.days[0];
    const k = day?.slots.length ?? 0;
    p.tap(`s0_${k}`);
    p.until('SlotOverlay');
    expect(p.shown()).toContain('DEADLIFT');
    p.tap('+sets');
    p.tap('save');
    p.until('CustomScene');
    p.tap('save');
    p.until('StartWeightsScene');
    p.tap('start');
    p.until('HomeScene');
    expect(getSave().progress.program).toBe('custom');
    const slots = getSave().progress.custom.days[0]?.slots ?? [];
    expect(slots[slots.length - 1]).toMatchObject({ lift: 'deadlift', sets: 4 });
    expect(p.shown()).toContain('DEADLIFT');

    p.tap('start');
    p.until('WorkoutScene');
    expect(getSave().progress.workout?.lifts.map((l) => l.lift)).toContain('deadlift');
    // The weight button opens the weight overlay; CANCEL closes it.
    p.tap('w0');
    p.until('WeightOverlay');
    p.tap('cancel');
    p.until('WorkoutScene');
    p.key('pause');
    p.until('HomeScene');
    expect(p.shown()).toContain('RESUME');

    // Changing the running routine with a workout in progress asks first.
    p.tap('programs');
    p.until('ProgramScene');
    p.tap('custom');
    p.until('CustomScene');
    p.tap('perWeek');
    p.tap('save');
    p.until('ConfirmOverlay');
    expect(p.shown()).toContain('SAVE?');
    p.tap('no');
    p.until('CustomScene');
    expect(getSave().progress.workout).not.toBeNull();
    p.tap('save');
    p.until('ConfirmOverlay');
    p.tap('yes');
    p.until('HomeScene');
    expect(getSave().progress.workout).toBeNull();

    expect([...p.problems]).toEqual([]);
  });

  it('opens and closes settings from home, and every other screen by its back arrow', async () => {
    const p = await boot('all', h);
    p.tap('settings');
    p.until('SettingsOverlay');
    p.key('pause');
    p.until('HomeScene');
    p.tap('programs');
    p.until('ProgramScene');
    p.tap('weights');
    p.until('StartWeightsScene');
    expect(p.shown()).toContain('SAVE');
    p.tap('back');
    p.until('ProgramScene');
    p.tap('back');
    p.until('HomeScene');
    p.tap('history');
    p.until('HistoryScene');
    p.tap('back');
    p.until('HomeScene');
    expect(p.seen).toEqual(
      new Set([
        'HomeScene',
        'SettingsOverlay',
        'ProgramScene',
        'StartWeightsScene',
        'HistoryScene',
      ]),
    );
    expect([...p.problems]).toEqual([]);
  });

  it('fits every day of every program on home, the workout and its history entry', async () => {
    const custom: CustomProgram = {
      perWeek: 3,
      days: [
        {
          name: 'DAY A',
          slots: ['squat', 'bench', 'row', 'ohp', 'curl', 'db_lateral', 'pullup', 'leg_press'].map(
            (l) => ({ ...newSlot(l), sets: 10, min: 8, max: 12 }),
          ),
        },
      ],
    };
    const p = await boot('all', h);
    updateCustom(custom);
    for (const prog of [...BUILT_IN.map((b) => b.id), CUSTOM_ID]) {
      const days = programById(prog)?.days.length ?? 0;
      for (let d = 0; d < days; d++) {
        chooseProgram(prog, {});
        setNextDay(d);
        flow.home();
        p.frames(2);
        p.tap('start');
        p.until('WorkoutScene');
        // Mark the last set of the last lift, which needs the list scrolled on long days.
        const w = getSave().progress.workout;
        const i = (w?.lifts.length ?? 1) - 1;
        const j = (w?.lifts[i]?.sets.length ?? 1) - 1;
        p.tap(`s${i}_${j}`);
        expect(getSave().progress.workout?.lifts[i]?.sets[j]?.done).toBeGreaterThanOrEqual(0);
        p.tap('finish');
        p.until('ConfirmOverlay');
        p.tap('yes');
        p.until('ResultsScene');
        p.seconds(1.5);
        p.tap('home');
        p.until('HomeScene');
        p.tap('history');
        p.until('HistoryScene');
        p.frames();
        const at = getSave().progress.history.at(-1)?.at;
        p.tap(`e${at}`);
        p.until('EntryOverlay');
        p.frames(2);
        p.key('pause');
        p.until('HistoryScene');
      }
    }
    expect([...p.problems]).toEqual([]);
  });

  it('draws home on every crafted save', async () => {
    for (const save of ['fresh', 'all', 'late', 'asleep', 'lifting'] as const) {
      const p = await boot(save, h);
      p.seconds(2);
      expect([...p.problems]).toEqual([]);
    }
  });
});
