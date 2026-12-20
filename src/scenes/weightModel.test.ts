import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { measure } from '../gfx/font';
import {
  FIVE_BY_FIVE,
  FIVE_THREE_ONE,
  MADCOW,
  newTrackState,
  platesPerSide,
  prescribe,
  stepFor,
  type Gear,
  type Program,
  type Slot,
} from '../lift';
import { getSave, resetSaveForTests, setUnit, trackStates, useMemorySave } from '../meta';
import { debugSave } from '../ui/debugSaves';
import {
  basisLabel,
  deltaFor,
  floorFor,
  plateLine,
  plateLines,
  plateText,
  setWeights,
  startValue,
  stepWeight,
} from './weightModel';
import type { Renderer } from '../gfx/renderer';
import { flow } from './flow';
import { applyWeight, weightContext, WeightOverlay } from './WeightOverlay';

// The real router pulls in every scene; the overlay only ever closes itself.
vi.mock('./flow', () => ({ flow: { closeOverlay: vi.fn() } }));

const LB: Gear = { unit: 'lb', bar: 45, smallest: 2.5 };
const KG: Gear = { unit: 'kg', bar: 20, smallest: 1.25 };

function slotOf(p: Program, day: number, i: number): Slot {
  const s = p.days[day]?.slots[i];
  if (!s) throw new Error('no slot');
  return s;
}

describe('basis label', () => {
  it('names what the number means', () => {
    expect(basisLabel('work', 'barbell')).toBe('WORK WEIGHT');
    expect(basisLabel('top', 'barbell')).toBe('TOP SET');
    expect(basisLabel(FIVE_THREE_ONE.tracks[0]?.basis, 'barbell')).toBe('TRAINING MAX');
    expect(basisLabel('work', 'bodyweight')).toBe('ADDED WEIGHT');
    expect(basisLabel(undefined, 'dumbbell')).toBe('WORK WEIGHT');
  });
});

describe('stepping', () => {
  it('steps by a pair of the smallest plate, and 10 lb or 5 kg', () => {
    expect(deltaFor('plus', LB)).toBe(5);
    expect(deltaFor('minus', LB)).toBe(-5);
    expect(deltaFor('plus10', LB)).toBe(10);
    expect(deltaFor('minus10', KG)).toBe(-5);
    expect(deltaFor('plus', KG)).toBe(2.5);
    expect(deltaFor('plus', { ...LB, smallest: 1.25 })).toBe(2.5);
  });

  it('stops at the bar for a barbell and at 0 otherwise', () => {
    const bar = floorFor('barbell', 45);
    expect(bar).toBe(45);
    expect(stepWeight(50, -10, 5, bar)).toBe(45);
    expect(stepWeight(45, -5, 5, bar)).toBe(45);
    expect(floorFor('dumbbell', 45)).toBe(0);
    expect(stepWeight(5, -10, 5, 0)).toBe(0);
    expect(stepWeight(0, -5, 5, 0)).toBe(0);
    expect(stepWeight(20, -2.5, 2.5, floorFor('barbell', 20))).toBe(20);
  });

  it('snaps a value off the grid back onto it, toward where it started', () => {
    expect(stepWeight(185, 5, 5, 45)).toBe(190);
    expect(stepWeight(137.5, 5, 5, 45)).toBe(140);
    expect(stepWeight(137.5, -5, 5, 45)).toBe(135);
    expect(stepWeight(61.25, 2.5, 2.5, 20)).toBe(62.5);
  });
});

describe('set weights', () => {
  it('a straight 5×5 has one weight', () => {
    expect(setWeights(slotOf(FIVE_BY_FIVE, 0, 0), newTrackState(135), 185, LB)).toEqual([185]);
  });

  it("an Angry Bovine ramp's distinct weights come from the edited top set", () => {
    const slot = slotOf(MADCOW, 0, 0);
    const ws = setWeights(slot, newTrackState(135), 185, LB);
    expect(ws).toEqual([90, 115, 140, 160, 185]);
    const expected = [
      ...new Set(prescribe(slot, newTrackState(185), LB).map((s) => s.weight)),
    ].sort((a, b) => a - b);
    expect(ws).toEqual(expected);
    // The medium day's back-off set repeats a ramp weight: listed once.
    const medium = setWeights(slotOf(MADCOW, 2, 0), newTrackState(200), 200, LB);
    expect(new Set(medium).size).toBe(medium.length);
    expect(Math.max(...medium)).toBe(205);
  });

  it("the 4-week wave follows the track's week", () => {
    const slot = slotOf(FIVE_THREE_ONE, 0, 0);
    expect(setWeights(slot, newTrackState(200), 200, LB)).toEqual([130, 150, 170]);
    expect(setWeights(slot, { ...newTrackState(200), count: 1 }, 200, LB)).toEqual([140, 160, 180]);
  });
});

describe('plates', () => {
  it('185 lb on a 45 bar: 45 and 25 a side', () => {
    // The ticket's "185 → 45 25 10 2.5" doesn't add up: (185 − 45) / 2 = 70 = 45 + 25.
    expect(platesPerSide(185, 45, 'lb', 2.5)).toEqual({ plates: [45, 25], rest: 0 });
    expect(plateLine(185, LB)).toEqual({ weight: 185, text: '185: 45 25', rest: 0 });
    // The rack has 35s, so 82.5 a side is 45 35 2.5, not 45 25 10 2.5.
    expect(plateLine(210, LB).text).toBe('210: 45 35 2.5');
    expect(plateLine(250, LB).text).toBe('250: 45 45 10 2.5');
  });

  it('the bar alone reads EMPTY BAR', () => {
    expect(plateLine(45, LB).text).toBe('45: EMPTY BAR');
    expect(plateLine(20, KG).text).toBe('20: EMPTY BAR');
  });

  it('kilogram plates', () => {
    expect(plateLine(100, KG).text).toBe('100: 25 15');
    expect(plateLine(62.5, KG).text).toBe('62.5: 20 1.25');
  });

  it('leaves what plates cannot make as a remainder', () => {
    // A 33 lb bar can't make 135 with plates in pairs: 1 lb a side is left over.
    expect(plateLine(135, { unit: 'lb', bar: 33, smallest: 2.5 })).toEqual({
      weight: 135,
      text: '135: 45 5',
      rest: 1,
    });
    expect(plateLine(50, { unit: 'lb', bar: 45, smallest: 5 })).toEqual({
      weight: 50,
      text: '50:',
      rest: 2.5,
    });
  });

  it('runs of three or more of a plate are counted', () => {
    expect(plateText([45, 45, 45, 45, 10])).toBe('45×4 10');
    expect(plateText([45, 45, 25])).toBe('45 45 25');
    expect(plateLine(495, LB).text).toBe('495: 45×5');
  });

  it('a dumbbell lift shows no plates', () => {
    expect(plateLines([40], 'dumbbell', LB)).toEqual({ lines: [], more: 0 });
    expect(plateLines([0], 'bodyweight', LB).lines).toHaveLength(0);
  });

  it('shows six lines, then counts the rest', () => {
    const r = plateLines([95, 115, 135, 155, 175, 195, 215, 235], 'barbell', LB);
    expect(r.lines).toHaveLength(6);
    expect(r.more).toBe(2);
  });

  it('every line fits the panel, even a heavy pull with a remainder beside it', () => {
    const room = 216 - 24;
    for (let w = 45; w <= 1000; w += 2.5) {
      const line = plateLine(w, { unit: 'lb', bar: 45, smallest: 1.25 });
      const off = line.rest > 0 ? measure(`+${line.rest} OFF`) + 6 : 0;
      expect(measure(line.text) + off, line.text).toBeLessThanOrEqual(room);
    }
    for (let w = 20; w <= 450; w += 1.25) {
      const line = plateLine(w, { unit: 'kg', bar: 20, smallest: 0.5 });
      expect(measure(line.text), line.text).toBeLessThanOrEqual(room);
    }
  });
});

describe('start value', () => {
  it('is the stored weight when today matches it', () => {
    const slot = slotOf(FIVE_BY_FIVE, 0, 0);
    const st = newTrackState(185);
    expect(startValue(slot, st, prescribe(slot, st, LB), LB)).toBe(185);
  });

  it("is today's weight after a TODAY ONLY change", () => {
    const slot = slotOf(FIVE_BY_FIVE, 0, 0);
    const today = prescribe(slot, newTrackState(195), LB);
    expect(startValue(slot, newTrackState(185), today, LB)).toBe(195);
    const ramp = slotOf(MADCOW, 0, 0);
    const rampToday = prescribe(ramp, newTrackState(205), LB);
    expect(startValue(ramp, newTrackState(185), rampToday, LB)).toBe(205);
  });
});

describe('applying a weight to the workout in progress', () => {
  beforeEach(() => {
    resetSaveForTests();
    useMemorySave(debugSave('lifting'));
  });

  const sets = (i: number) => getSave().progress.workout?.lifts[i]?.sets ?? [];

  it('opens on the squat with its plates', () => {
    const c = weightContext(0);
    expect(c?.name).toBe('SQUAT');
    expect(c?.equipment).toBe('barbell');
    expect(c?.basis).toBe('WORK WEIGHT');
    expect(c?.start).toBe(trackStates().squat?.weight);
    if (!c) return;
    const lines = plateLines(setWeights(c.slot, c.state, c.start, c.gear), c.equipment, c.gear);
    expect(lines.lines).toHaveLength(1);
    expect(lines.lines[0]?.text.startsWith(`${c.start}: 45`)).toBe(true);
    expect(weightContext(99)).toBeNull();
  });

  it('TODAY ONLY changes the sets but not the stored track, and keeps the marks', () => {
    const stored = trackStates().squat?.weight ?? 0;
    const marks = sets(0).map((s) => s.done);
    expect(marks.filter((d) => d >= 0)).toHaveLength(2);
    expect(applyWeight(0, stored + 10, false)).toBe(true);
    expect(sets(0).every((s) => s.weight === stored + 10)).toBe(true);
    expect(sets(0).map((s) => s.done)).toEqual(marks);
    expect(trackStates().squat?.weight).toBe(stored);
    // Reopening shows today's weight, not the stored one.
    expect(weightContext(0)?.start).toBe(stored + 10);
  });

  it('FROM NOW ON changes both', () => {
    const stored = trackStates().squat?.weight ?? 0;
    const marks = sets(0).map((s) => s.done);
    expect(applyWeight(0, stored - 20, true)).toBe(true);
    expect(sets(0).every((s) => s.weight === stored - 20)).toBe(true);
    expect(sets(0).map((s) => s.done)).toEqual(marks);
    expect(trackStates().squat?.weight).toBe(stored - 20);
    expect(weightContext(0)?.start).toBe(stored - 20);
  });

  it('leaves the other lifts alone', () => {
    const before = sets(1).map((s) => s.weight);
    applyWeight(0, 300, true);
    expect(sets(1).map((s) => s.weight)).toEqual(before);
  });

  it('works in kilograms', () => {
    setUnit('kg');
    const c = weightContext(0);
    expect(c?.gear.unit).toBe('kg');
    expect(c?.floor).toBe(20);
    if (!c) return;
    const up = stepWeight(c.start, deltaFor('plus', c.gear), stepFor(c.gear.smallest), c.floor);
    expect(up).toBe(c.start + 2.5);
    expect(applyWeight(0, up, true)).toBe(true);
    expect(trackStates().squat?.weight).toBe(up);
    expect(sets(0).every((s) => s.weight === up)).toBe(true);
    const line = plateLine(up, c.gear);
    const per = platesPerSide(up, 20, 'kg', 1.25);
    expect(per.rest).toBe(0);
    expect(line.text).toBe(`${up}: ${per.plates.join(' ')}`);
  });
});

// No browser here: the scene draws into a renderer that records text and swallows the rest,
// so layout and taps can be checked without looking at pixels.
describe('the overlay, drawn headless', () => {
  const noop = (): void => {};
  const ctx2d = new Proxy({} as Record<string | symbol, unknown>, {
    get: (t, k) => (k in t ? t[k] : noop),
    set: (t, k, v) => {
      t[k] = v;
      return true;
    },
  });
  const realDocument = (globalThis as { document?: unknown }).document;
  beforeAll(() => {
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }),
    };
  });
  afterAll(() => {
    (globalThis as { document?: unknown }).document = realDocument;
  });

  function renderer(h: number): Renderer & { texts: string[] } {
    const texts: string[] = [];
    return {
      texts,
      width: 240,
      height: h,
      offsetY: 0,
      shakeX: 0,
      shakeY: 0,
      ctx: ctx2d as unknown as CanvasRenderingContext2D,
      rect: noop,
      circle: noop,
      sprite: noop,
      text: (str: string) => {
        texts.push(str);
      },
    } as unknown as Renderer & { texts: string[] };
  }

  function open(lift = 0): WeightOverlay {
    const o = new WeightOverlay();
    o.enter({ lift });
    return o;
  }

  function tap(o: WeightOverlay, id: string): void {
    const it = o.menuItems().find((i) => i.id === id);
    if (!it) throw new Error(`no item ${id}`);
    const x = it.x + it.w / 2;
    const y = it.y + it.h / 2;
    o.onPointer({ type: 'down', id: 1, pointerType: 'touch', x, y });
    o.onPointer({ type: 'up', id: 1, pointerType: 'touch', x, y });
  }

  beforeEach(() => {
    resetSaveForTests();
    useMemorySave(debugSave('lifting'));
    vi.mocked(flow.closeOverlay).mockClear();
  });

  it('lays out every item on screen and inside the panel at 400 and 520', () => {
    for (const h of [400, 520]) {
      const o = open();
      const r = renderer(h);
      o.render(r);
      const ids = o.menuItems().map((i) => i.id);
      expect(ids).toEqual([
        'value',
        'minus10',
        'minus',
        'plus',
        'plus10',
        'today',
        'always',
        'cancel',
      ]);
      for (const it of o.menuItems()) {
        expect(it.x).toBeGreaterThanOrEqual(12);
        expect(it.x + it.w).toBeLessThanOrEqual(228);
        expect(it.y).toBeGreaterThan(0);
        expect(it.y + it.h).toBeLessThan(h);
        expect(it.h).toBeGreaterThanOrEqual(22);
      }
      const squat = trackStates().squat?.weight ?? 0;
      expect(r.texts).toContain('WORK WEIGHT');
      expect(r.texts).toContain('PLATES PER SIDE');
      expect(r.texts.some((t) => t.startsWith(`${squat}: `))).toBe(true);
      expect(r.texts).toEqual(expect.arrayContaining(['-10', '-5', '+5', '+10', 'LB']));
    }
  });

  it('+5 then TODAY ONLY re-prescribes the workout and closes', () => {
    const stored = trackStates().squat?.weight ?? 0;
    const o = open();
    o.render(renderer(400));
    tap(o, 'plus');
    tap(o, 'plus10');
    tap(o, 'today');
    o.update(0.016);
    expect(flow.closeOverlay).toHaveBeenCalledTimes(1);
    expect(getSave().progress.workout?.lifts[0]?.sets[0]?.weight).toBe(stored + 15);
    expect(trackStates().squat?.weight).toBe(stored);
  });

  it('left and right on the value row step it; FROM NOW ON stores it', () => {
    const stored = trackStates().squat?.weight ?? 0;
    const o = open();
    o.render(renderer(400));
    o.onUi({ kind: 'nav', dx: -1, dy: 0 });
    o.onUi({ kind: 'nav', dx: -1, dy: 0 });
    tap(o, 'always');
    o.update(0.016);
    expect(trackStates().squat?.weight).toBe(stored - 10);
  });

  it('never goes under the bar', () => {
    const o = open();
    o.render(renderer(400));
    for (let i = 0; i < 40; i++) tap(o, 'minus10');
    tap(o, 'today');
    o.update(0.016);
    expect(getSave().progress.workout?.lifts[0]?.sets[0]?.weight).toBe(45);
  });

  it('Esc and CANCEL close without changes', () => {
    const before = JSON.stringify(getSave().progress);
    const a = open();
    a.render(renderer(400));
    tap(a, 'plus10');
    a.onUi({ kind: 'pause' });
    a.update(0.016);
    const b = open();
    b.render(renderer(400));
    tap(b, 'plus10');
    tap(b, 'cancel');
    b.update(0.016);
    expect(flow.closeOverlay).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(getSave().progress)).toBe(before);
  });

  it('closes at once when there is no such lift', () => {
    const o = open(42);
    o.update(0.016);
    expect(flow.closeOverlay).toHaveBeenCalledTimes(1);
  });
});
