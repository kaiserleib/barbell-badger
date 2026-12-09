import { describe, expect, it } from 'vitest';
import {
  FIVE_BY_FIVE,
  FIVE_THREE_ONE_BBB,
  MADCOW,
  startStates,
  startWorkout,
  WAVE,
  type Gear,
  type Workout,
  type WorkSet,
} from '../lift';
import {
  Chatter,
  circleDiameter,
  circleState,
  circleTarget,
  finishQuestion,
  footerTop,
  isTappable,
  layoutWorkout,
  LIST_PAD,
  LIST_TOP,
  listRects,
  parseItem,
  REST_LONG,
  RestWatch,
  schemeLine,
  tapOutcome,
  tappableIds,
  zoneAt,
} from './workoutView';

const GEAR: Gear = { unit: 'lb', bar: 45, smallest: 2.5 };
const REST = { easy: 90, hard: 180, fail: 300 };
const NOW = 1_700_000_000_000;

function day(p: typeof MADCOW, i: number): Workout {
  return startWorkout(p, i, startStates(p, GEAR), GEAR, NOW);
}

describe('circleDiameter', () => {
  it('caps at 30 and shrinks to fit 224 px with 4 px gaps', () => {
    expect(circleDiameter(1)).toBe(30);
    expect(circleDiameter(3)).toBe(30);
    expect(circleDiameter(5)).toBe(30);
    expect(circleDiameter(6)).toBe(30);
    expect(circleDiameter(10)).toBe(18);
    for (const n of [7, 8, 9, 10]) {
      const d = circleDiameter(n);
      expect(n * d + 4 * (n - 1)).toBeLessThanOrEqual(224);
    }
  });
});

describe('layoutWorkout', () => {
  it('5×5 day: three blocks of 61, no weights under the circles', () => {
    const l = layoutWorkout(day(FIVE_BY_FIVE, 0));
    expect(l.blocks.map((b) => b.height)).toEqual([61, 61, 61]);
    expect(l.blocks.map((b) => b.top)).toEqual([LIST_PAD, LIST_PAD + 61, LIST_PAD + 122]);
    expect(l.blocks.every((b) => !b.showWeights && b.d === 30)).toBe(true);
    expect(l.contentH).toBe(LIST_PAD + 183);
  });

  it('Madcow medium day: six sets of differing weights each', () => {
    const w = day(MADCOW, 2);
    expect(w.lifts.every((x) => x.sets.length === 6)).toBe(true);
    const l = layoutWorkout(w);
    expect(l.blocks.map((b) => b.height)).toEqual([71, 71, 71]);
    expect(l.blocks.every((b) => b.showWeights)).toBe(true);
    expect(l.contentH).toBe(LIST_PAD + 213);
  });

  it('5/3/1 BBB day: the wave shows weights, the 5×10 does not', () => {
    const l = layoutWorkout(day(FIVE_THREE_ONE_BBB, 0));
    expect(l.blocks.map((b) => b.height)).toEqual([71, 61]);
    expect(l.blocks.map((b) => b.showWeights)).toEqual([true, false]);
    expect(l.contentH).toBe(LIST_PAD + 132);
  });

  it('10 sets: smaller circles, block 21 + d + 10', () => {
    const sets: WorkSet[] = Array.from({ length: 10 }, () => ({ weight: 50, reps: 5, done: -1 }));
    const l = layoutWorkout({ lifts: [{ slot: 0, lift: 'curl', track: 'curl', sets }] });
    expect(l.blocks[0]?.d).toBe(18);
    expect(l.blocks[0]?.height).toBe(49);
  });
});

describe('schemeLine', () => {
  it('straight, with + for AMRAP', () => {
    expect(schemeLine({ kind: 'straight', sets: 5, reps: 5 })).toBe('5×5');
    expect(schemeLine({ kind: 'straight', sets: 1, reps: 5 })).toBe('1×5');
    expect(schemeLine({ kind: 'straight', sets: 3, reps: 5, amrap: true })).toBe('3×5+');
  });
  it('range', () => {
    expect(schemeLine({ kind: 'range', sets: 3, min: 8, max: 12 })).toBe('3×8-12');
  });
  it('wave by week, deload in week 4', () => {
    const s = { kind: 'wave', weeks: WAVE } as const;
    expect(schemeLine(s, 0)).toBe('WEEK 1: 5/5/5+');
    expect(schemeLine(s, 1)).toBe('WEEK 2: 3/3/3+');
    expect(schemeLine(s, 2)).toBe('WEEK 3: 5/3/1+');
    expect(schemeLine(s, 3)).toBe('WEEK 4: DELOAD');
  });
  it('ramp, with runs of reps when they differ', () => {
    const heavy = MADCOW.days[0]?.slots[0]?.scheme;
    const medium = MADCOW.days[2]?.slots[0]?.scheme;
    if (!heavy || !medium) throw new Error('madcow');
    expect(schemeLine(heavy)).toBe('RAMP 5×5');
    expect(schemeLine(medium)).toBe('RAMP 4×5, 1×3, 1×8');
  });
  it('percent', () => {
    expect(schemeLine({ kind: 'percent', sets: 5, reps: 10, pct: 0.5 })).toBe('5×10 AT 50%');
    expect(schemeLine({ kind: 'percent', sets: 3, reps: 5, pct: 0.625 })).toBe('3×5 AT 62.5%');
  });
});

describe('circles', () => {
  it('target text and state', () => {
    expect(circleTarget({ weight: 0, reps: 5, done: -1 })).toBe('5');
    expect(circleTarget({ weight: 0, reps: 8, max: 12, done: -1 })).toBe('12');
    expect(circleTarget({ weight: 0, reps: 5, amrap: true, done: -1 })).toBe('5+');
    expect(circleState({ weight: 0, reps: 5, done: -1 })).toBe('empty');
    expect(circleState({ weight: 0, reps: 5, done: 5 })).toBe('made');
    expect(circleState({ weight: 0, reps: 5, done: 4 })).toBe('short');
    expect(circleState({ weight: 0, reps: 8, max: 12, done: 9 })).toBe('made');
  });
});

describe('tappable items', () => {
  const w = day(FIVE_BY_FIVE, 0);
  const layout = layoutWorkout(w);
  const rects = listRects(w, layout);

  it('ids in reading order', () => {
    expect(rects.slice(0, 7).map((r) => r.id)).toEqual([
      'w0',
      's0_0',
      's0_1',
      's0_2',
      's0_3',
      's0_4',
      'w1',
    ]);
    expect(parseItem('s2_4')).toEqual([2, 4]);
    expect(parseItem('w1')).toEqual([1, -1]);
    expect(parseItem('finish')).toBeNull();
  });

  it('everything at 400 px with no scroll; nothing under the footer', () => {
    expect(tappableIds(rects, 0, 400)).toHaveLength(rects.length);
    // Content 189 high, view 294: scrolled far down the first block is under the header.
    expect(isTappable(LIST_PAD, 30, 40, 400)).toBe(false);
    expect(isTappable(LIST_PAD + 61 + 21, 30, 40, 400)).toBe(true);
  });

  it('a long day: only what is between header and footer', () => {
    const sets: WorkSet[] = Array.from({ length: 5 }, () => ({ weight: 50, reps: 5, done: -1 }));
    const lifts = Array.from({ length: 8 }, (_, i) => ({
      slot: i,
      lift: 'curl',
      track: 'curl',
      sets,
    }));
    const big = { lifts };
    const l = layoutWorkout(big);
    expect(l.contentH).toBe(LIST_PAD + 8 * 61);
    const r = listRects(big, l);
    const at0 = tappableIds(r, 0, 400);
    expect(at0).toContain('s0_0');
    expect(at0).toContain('s3_0');
    expect(at0).not.toContain('s5_0');
    const scroll = 200;
    const at200 = tappableIds(r, scroll, 400);
    expect(at200).not.toContain('s0_0');
    expect(at200).not.toContain('w3');
    expect(at200).toContain('s3_0');
    expect(at200).toContain('s7_0');
    for (const id of at200) {
      const it = r.find((x) => x.id === id);
      if (!it) throw new Error(id);
      const cy = LIST_TOP + it.y - scroll + it.h / 2;
      expect(cy).toBeGreaterThanOrEqual(LIST_TOP);
      expect(cy).toBeLessThan(footerTop(400));
    }
  });

  it('zones', () => {
    expect(zoneAt(10, 400)).toBe('header');
    expect(zoneAt(30, 400)).toBe('list');
    expect(zoneAt(323, 400)).toBe('list');
    expect(zoneAt(324, 400)).toBe('footer');
    expect(zoneAt(443, 520)).toBe('list');
  });
});

describe('tapOutcome', () => {
  const w = day(FIVE_BY_FIVE, 0);

  it('empty → made: set_done, the clock starts at the easy rest, a pop', () => {
    const o = tapOutcome(w, 0, 0, REST, NOW + 1000);
    expect(o?.workout.lifts[0]?.sets[0]?.done).toBe(5);
    expect(o?.sfx).toBe('set_done');
    expect(o?.madeFromEmpty).toBe(true);
    expect(o?.pop).toBe(true);
    expect(o?.workout.restFrom).toBe(NOW + 1000);
    expect(o?.workout.restFor).toBe(90);
  });

  it('made → short: set_miss and the failed rest', () => {
    const a = tapOutcome(w, 0, 0, REST, NOW);
    if (!a) throw new Error();
    const b = tapOutcome(a.workout, 0, 0, REST, NOW + 5);
    expect(b?.workout.lifts[0]?.sets[0]?.done).toBe(4);
    expect(b?.sfx).toBe('set_miss');
    expect(b?.madeToShort).toBe(true);
    expect(b?.madeFromEmpty).toBe(false);
    expect(b?.workout.restFor).toBe(300);
  });

  it('emptying the only marked set stops the clock; emptying another keeps it', () => {
    let cur = w;
    for (let i = 0; i < 7; i++) cur = tapOutcome(cur, 0, 0, REST, NOW + i)?.workout ?? cur;
    expect(cur.lifts[0]?.sets[0]?.done).toBe(-1);
    expect(cur.restFrom).toBe(0);

    let two = tapOutcome(w, 0, 0, REST, NOW)?.workout ?? w;
    two = tapOutcome(two, 0, 1, REST, NOW + 10)?.workout ?? two;
    for (let i = 0; i < 6; i++) two = tapOutcome(two, 0, 1, REST, NOW + 20 + i)?.workout ?? two;
    expect(two.lifts[0]?.sets[1]?.done).toBe(-1);
    expect(two.restFrom).toBe(NOW + 24);
  });

  it('AMRAP 2 over its target reports the reps', () => {
    const amrap: Workout = {
      ...w,
      lifts: [
        {
          slot: 0,
          lift: 'squat',
          track: 'squat',
          sets: [{ weight: 100, reps: 5, amrap: true, done: -1 }],
        },
      ],
    };
    let cur = amrap;
    const reps: number[] = [];
    for (let i = 0; i < 3; i++) {
      const o = tapOutcome(cur, 0, 0, REST, NOW);
      if (!o) throw new Error();
      reps.push(o.amrapReps);
      cur = o.workout;
    }
    expect(reps).toEqual([0, 0, 7]);
    expect(cur.restFor).toBe(180);
  });

  it('out of range is null', () => {
    expect(tapOutcome(w, 9, 0, REST, NOW)).toBeNull();
  });
});

describe('finishQuestion', () => {
  const w = day(FIVE_BY_FIVE, 0);
  const mark = (x: Workout, n: number): Workout => ({
    ...x,
    lifts: x.lifts.map((l, li) => ({
      ...l,
      sets: l.sets.map((s, si) => ({ ...s, done: li * 5 + si < n ? 5 : -1 })),
    })),
  });
  it('asks with some empty, with none marked, not when all are marked', () => {
    expect(finishQuestion(w)).toEqual(['NOTHING MARKED.', 'LOG IT AS SKIPPED?']);
    expect(finishQuestion(mark(w, 10))).toEqual(['5 SETS NOT MARKED.', 'THEY COUNT AS SKIPPED.']);
    expect(finishQuestion(mark(w, 14))?.[0]).toBe('1 SET NOT MARKED.');
    expect(finishQuestion(mark(w, 15))).toBeNull();
  });
});

describe('RestWatch', () => {
  const clockAt = (from: number, target: number) => ({ restFrom: from, restFor: target });

  it('fires each cue once, and again after a restart', () => {
    const r = new RestWatch();
    const c = clockAt(NOW, 90);
    r.prime(c, NOW + 40_000);
    expect(r.check(c, NOW + 89_000)).toEqual({ done: false, long: false });
    expect(r.check(c, NOW + 90_000)).toEqual({ done: true, long: false });
    expect(r.check(c, NOW + 95_000)).toEqual({ done: false, long: false });
    expect(r.check(c, NOW + (90 + REST_LONG) * 1000)).toEqual({ done: false, long: true });
    expect(r.check(c, NOW + 400_000)).toEqual({ done: false, long: false });
    const c2 = clockAt(NOW + 500_000, 90);
    expect(r.check(c2, NOW + 590_000)).toEqual({ done: true, long: false });
  });

  it('opening the screen past the target cues nothing; no clock, no cues', () => {
    const r = new RestWatch();
    const c = clockAt(NOW, 90);
    r.prime(c, NOW + 100_000);
    expect(r.check(c, NOW + 101_000)).toEqual({ done: false, long: false });
    expect(r.check(c, NOW + 211_000)).toEqual({ done: false, long: true });
    expect(r.check(clockAt(0, 90), NOW)).toEqual({ done: false, long: false });
  });
});

describe('Chatter', () => {
  it('one new line per 1.5 s; a newer waiting line replaces an older one', () => {
    const c = new Chatter<string>();
    expect(c.offer('a', 0)).toBe('a');
    expect(c.offer('b', 0.5)).toBeNull();
    expect(c.offer('c', 1)).toBeNull();
    expect(c.poll(1.4)).toBeNull();
    expect(c.poll(1.5)).toBe('c');
    expect(c.poll(5)).toBeNull();
    expect(c.offer('d', 3.1)).toBe('d');
  });
});
