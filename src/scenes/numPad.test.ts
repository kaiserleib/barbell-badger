import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SceneManager, type ScenePointer } from '../engine/scene';
import { getFont, glyphFor, type FontId } from '../gfx/font';
import type { Renderer } from '../gfx/renderer';
import type { UiChar } from '../input';
import type { Gear } from '../lift';
import { getSave, programById, resetSaveForTests, trackStates, useMemorySave } from '../meta';
import { debugSave, MenuScene, type MenuItem } from '../ui';
import { flow, initFlow } from './flow';
import {
  padOpen,
  padPress,
  padShown,
  padValue,
  snapNote,
  weightSnap,
  type PadKey,
  type PadState,
} from './numPad';

const LB: Gear = { unit: 'lb', bar: 45, smallest: 2.5 };
const LB_FINE: Gear = { unit: 'lb', bar: 45, smallest: 1.25 };
const KG: Gear = { unit: 'kg', bar: 20, smallest: 1.25 };

function typed(s: PadState, keys: string): PadState {
  for (const k of keys) s = padPress(s, (k === '<' ? 'back' : k) as PadKey);
  return s;
}

describe('typing on the pad', () => {
  it('opens on the value, selected, and the first key replaces it', () => {
    const s = padOpen(135);
    expect(s).toEqual({ text: '135', fresh: true });
    expect(typed(s, '2').text).toBe('2');
    expect(typed(s, '225').text).toBe('225');
    expect(typed(s, '.').text).toBe('0.');
  });

  it('opens with a key already typed when typing opened it', () => {
    expect(padOpen(135, '2')).toEqual({ text: '2', fresh: false });
  });

  it('deletes one character with backspace after the first key, everything before it', () => {
    expect(typed(padOpen(135), '<').text).toBe('');
    expect(typed(padOpen(135), '225<').text).toBe('22');
    expect(typed(padOpen(135), '2<<<').text).toBe('');
  });

  it('takes one decimal point and one digit after it', () => {
    expect(typed(padOpen(0), '137.5').text).toBe('137.5');
    expect(typed(padOpen(0), '137.55').text).toBe('137.5');
    expect(typed(padOpen(0), '13.7.').text).toBe('13.7');
    expect(typed(padOpen(0), '1.<5').text).toBe('15');
  });

  it('takes at most four digits before the point, and no leading zeros', () => {
    expect(typed(padOpen(0), '12345').text).toBe('1234');
    expect(typed(padOpen(0), '1234.5').text).toBe('1234.5');
    expect(typed(padOpen(0), '005').text).toBe('5');
    expect(typed(padOpen(0), '0.5').text).toBe('0.5');
  });

  it('shows a dim 0 and disables OK when empty', () => {
    const empty = typed(padOpen(135), '<');
    expect(padValue(empty)).toBeNull();
    expect(padShown(empty)).toEqual({ text: '0', empty: true });
    expect(padValue(typed(padOpen(135), '0'))).toBe(0);
    expect(padValue(typed(padOpen(135), '92.5'))).toBe(92.5);
    expect(padValue(typed(padOpen(135), '7.'))).toBe(7);
  });
});

describe('what the typed weight becomes', () => {
  const note = (n: number, g: Gear, eq: 'barbell' | 'dumbbell' = 'barbell'): string =>
    snapNote(n, weightSnap(eq, g)(n), eq === 'barbell' ? g.bar : 0);

  it('rounds to a pair of the smallest plate, in lb', () => {
    expect(weightSnap('barbell', LB)(137)).toBe(135);
    expect(note(137, LB)).toBe('ROUNDS TO 135');
    expect(note(137, LB_FINE)).toBe('ROUNDS TO 137.5');
    expect(note(225, LB)).toBe('');
  });

  it('floors at the bar on a barbell, not on other gear', () => {
    expect(weightSnap('barbell', LB)(20)).toBe(45);
    expect(note(20, LB)).toBe('BAR IS 45');
    expect(note(20, LB, 'dumbbell')).toBe('');
    expect(note(0, LB, 'dumbbell')).toBe('');
  });

  it('does the same in kg', () => {
    expect(note(101, KG)).toBe('ROUNDS TO 100');
    expect(note(102.5, KG)).toBe('');
    expect(note(15, KG)).toBe('BAR IS 20');
    expect(weightSnap('barbell', KG)(15)).toBe(20);
  });

  it('says nothing when nothing is typed', () => {
    expect(snapNote(null, 45, 45)).toBe('');
  });
});

// --- The pad in the real scenes, headless (as session.test.ts drives them) --------------------

const big = vi.hoisted(() => ({ drawn: [] as string[] }));
vi.mock('../ui', async (importOriginal) => {
  const ui = await importOriginal<typeof import('../ui')>();
  return {
    ...ui,
    drawBigText: (...a: Parameters<typeof ui.drawBigText>): void => {
      big.drawn.push(a[1]);
      ui.drawBigText(...a);
    },
  };
});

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
    createElement: () => ({ width: 0, height: 0, getContext: () => fakeContext() }),
  };
});
afterAll(() => {
  (globalThis as { document?: unknown }).document = realDocument;
});

class Phone {
  readonly sm = new SceneManager();
  texts: { str: string; font: FontId }[] = [];
  bigs: string[] = [];
  readonly problems = new Set<string>();
  private readonly r: Renderer;

  constructor(readonly h: number) {
    initFlow(this.sm);
    this.r = {
      width: 240,
      height: h,
      offsetY: 0,
      shakeX: 0,
      shakeY: 0,
      ctx: fakeContext(),
      rect: noop,
      circle: noop,
      sprite: noop,
      text: (str: string, _x: number, _y: number, o: { font?: FontId } = {}) => {
        this.texts.push({ str, font: o.font ?? 'ui' });
      },
    } as unknown as Renderer;
  }

  name(): string {
    return this.sm.top?.constructor.name ?? '';
  }

  items(): readonly MenuItem[] {
    const t = this.sm.top;
    return t instanceof MenuScene ? t.menuItems() : [];
  }

  item(id: string): MenuItem {
    const it = this.items().find((i) => i.id === id);
    if (!it) throw new Error(`${this.name()} has no item "${id}"`);
    return it;
  }

  shown(): string[] {
    return [...this.texts.map((t) => t.str), ...this.bigs];
  }

  frames(n = 1): void {
    for (let i = 0; i < n; i++) {
      this.sm.update(1 / 60);
      this.texts = [];
      big.drawn.length = 0;
      this.sm.render(this.r, 1);
      this.bigs = [...big.drawn];
      for (const t of this.texts) {
        const f = getFont(t.font);
        for (const ch of t.str)
          if (glyphFor(f, ch.charCodeAt(0)) === f.fallback) this.problems.add(`no glyph "${ch}"`);
      }
      for (const it of this.items())
        if (it.x < 0 || it.x + it.w > 240 || it.y < 0 || it.y + it.h > this.h)
          this.problems.add(`${this.name()}: ${it.id} off screen`);
    }
  }

  until(name: string): void {
    for (let i = 0; i < 30 && this.name() !== name; i++) this.frames();
    expect(this.name(), `waiting for ${name}`).toBe(name);
  }

  pointer(type: ScenePointer['type'], x: number, y: number): void {
    this.sm.pointer({ type, id: 1, pointerType: 'touch', x, y });
  }

  tap(id: string): void {
    this.frames();
    const it = this.item(id);
    this.pointer('down', it.x + it.w / 2, it.y + it.h / 2);
    this.pointer('up', it.x + it.w / 2, it.y + it.h / 2);
    this.frames(2);
  }

  /** Taps keys on the pad: "225" taps k2 k2 k5; "." is kdot and "<" kback. */
  type(keys: string): void {
    for (const k of keys) this.tap(k === '.' ? 'kdot' : k === '<' ? 'kback' : `k${k}`);
  }

  ui(e: Parameters<MenuScene['onUi']>[0]): void {
    const t = this.sm.top;
    if (t instanceof MenuScene) t.onUi(e);
    this.frames(2);
  }

  char(ch: UiChar): void {
    this.ui({ kind: 'char', ch });
  }
}

function onSave(save: 'lifting' | 'fresh', h = 400): Phone {
  resetSaveForTests();
  useMemorySave(debugSave(save));
  return new Phone(h);
}

function squatWeights(): number[] {
  return getSave().progress.workout?.lifts[0]?.sets.map((s) => s.weight) ?? [];
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation((...a) => {
    throw new Error(`console.error: ${a.join(' ')}`);
  });
});

describe.each([400, 520])('the pad over the weight overlay at h %i', (h) => {
  function overlay(): Phone {
    const p = onSave('lifting', h);
    flow.workout();
    p.until('WorkoutScene');
    p.tap('w0');
    p.until('WeightOverlay');
    expect(p.shown()).toContain(start());
    return p;
  }

  /** The squat's stored weight, which the overlay opens on. */
  function start(): string {
    const track = getSave().progress.workout?.lifts[0]?.track ?? '';
    return String(trackStates()[track]?.weight);
  }

  it('opens from a tap on the value; 2 2 5 OK sets 225 and its plates', () => {
    const p = overlay();
    p.tap('value');
    p.until('NumPadOverlay');
    expect(p.shown()).toContain('SQUAT');
    for (const it of p.items().filter((i) => i.id.startsWith('k'))) {
      expect(it.w).toBeGreaterThanOrEqual(44);
      expect(it.h).toBeGreaterThanOrEqual(28);
    }
    p.type('225');
    expect(p.shown()).toContain('225');
    p.tap('ok');
    p.until('WeightOverlay');
    expect(p.shown()).toContain('225');
    expect(p.shown()).toContain('225: 45 45');
    p.tap('today');
    p.until('WorkoutScene');
    expect(squatWeights().every((w) => w === 225)).toBe(true);
    expect([...p.problems]).toEqual([]);
  });

  it('rounds 137 to 135 and floors 20 at the bar', () => {
    const p = overlay();
    p.tap('value');
    p.until('NumPadOverlay');
    p.type('137');
    expect(p.shown()).toContain('ROUNDS TO 135');
    p.type('<<<20');
    expect(p.shown()).toContain('BAR IS 45');
    p.type('<<137');
    p.tap('ok');
    p.until('WeightOverlay');
    expect(p.shown()).toContain('135');
    p.tap('value');
    p.until('NumPadOverlay');
    p.type('<');
    // Empty: OK does nothing.
    p.tap('ok');
    p.frames(2);
    expect(p.name()).toBe('NumPadOverlay');
    expect([...p.problems]).toEqual([]);
  });

  it('opens pre-typed from a digit on the focused value, and takes keys to OK', () => {
    const p = overlay();
    // The value is focused when the overlay opens.
    p.char('2');
    p.until('NumPadOverlay');
    expect(p.shown()).toContain('2');
    p.char('0');
    p.char('5');
    p.ui({ kind: 'confirm' });
    p.until('WeightOverlay');
    expect(p.shown()).toContain('205');
    // Enter on the value opens the pad too.
    p.ui({ kind: 'confirm' });
    p.until('NumPadOverlay');
    p.char('back');
    p.char('9');
    p.ui({ kind: 'confirm' });
    p.until('WeightOverlay');
    expect(p.shown()).toContain('45');
  });

  it('closes with no change on Esc, CANCEL and a tap outside the panel', () => {
    const p = overlay();
    p.tap('value');
    p.until('NumPadOverlay');
    p.type('9');
    p.ui({ kind: 'pause' });
    p.until('WeightOverlay');
    expect(p.shown()).toContain(start());

    p.tap('value');
    p.until('NumPadOverlay');
    p.type('9');
    p.tap('cancel');
    p.until('WeightOverlay');
    expect(p.shown()).toContain(start());

    p.tap('value');
    p.until('NumPadOverlay');
    p.type('9');
    p.pointer('down', 120, 2);
    p.pointer('up', 120, 2);
    p.frames(2);
    p.until('WeightOverlay');
    expect(p.shown()).toContain(start());
    expect(p.shown()).not.toContain('9');
  });
});

describe('the pad on start weights', () => {
  const tracks = programById('5x5')?.tracks ?? [];

  function startWeights(): Phone {
    const p = onSave('fresh');
    flow.startWeights({ program: '5x5' });
    p.until('StartWeightsScene');
    return p;
  }

  it('opens from a tap on the number, not the name; the result lands on that row', () => {
    const p = startWeights();
    p.tap('r0');
    p.frames(2);
    expect(p.name()).toBe('StartWeightsScene');
    p.tap('n0');
    p.until('NumPadOverlay');
    p.type('225');
    p.tap('ok');
    p.until('StartWeightsScene');
    expect(p.shown()).toContain('225 LB');
    // − and + still step it.
    p.tap('p0');
    expect(p.shown()).toContain('230 LB');
    p.tap('start');
    p.until('HomeScene');
    expect(trackStates()[tracks[0]?.id ?? '']?.weight).toBe(230);
    expect([...p.problems]).toEqual([]);
  });

  it('opens pre-typed from a digit on a focused row, and from Enter on it', () => {
    const p = startWeights();
    p.tap('r1');
    p.char('2');
    p.until('NumPadOverlay');
    p.char('0');
    p.char('5');
    p.ui({ kind: 'confirm' });
    p.until('StartWeightsScene');
    expect(p.shown()).toContain('205 LB');

    p.ui({ kind: 'confirm' });
    p.until('NumPadOverlay');
    p.char('9');
    p.ui({ kind: 'pause' });
    p.until('StartWeightsScene');
    expect(p.shown()).toContain('205 LB');

    p.tap('start');
    p.until('HomeScene');
    expect(trackStates()[tracks[1]?.id ?? '']?.weight).toBe(205);
  });
});
