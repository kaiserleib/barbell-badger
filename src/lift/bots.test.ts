import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BUILT_IN,
  customToProgram,
  defaultCustom,
  FIVE_BY_FIVE,
  FIVE_THREE_ONE,
  FIVE_THREE_ONE_BBB,
  LB_PER_KG,
  liftById,
  MADCOW,
  roundWeight,
  stepFor,
  type Gear,
  type Program,
} from '.';
import {
  balanceTables,
  KG_GEAR,
  LB_GEAR,
  mulberry32,
  perfectLifter,
  realisticLifter,
  schedule,
  simulate,
  skipperLifter,
  type Lifter,
  type SimResult,
} from './bots';

const WEEKS = 52;
const MAKERS: Record<string, (p: Program) => Lifter> = {
  perfect: () => perfectLifter(),
  realistic: (p) => realisticLifter(p),
  skipper: () => skipperLifter(),
};

const cache = new Map<string, SimResult>();
function run(p: Program, lifter: string, gear: Gear = LB_GEAR): SimResult {
  const key = `${p.id}/${lifter}/${gear.unit}`;
  let r = cache.get(key);
  if (!r) {
    const make = MAKERS[lifter];
    if (!make) throw new Error(lifter);
    r = simulate(p, make(p), WEEKS, { gear });
    cache.set(key, r);
  }
  return r;
}

function inc(p: Program, track: string, gear: Gear): number {
  const t = p.tracks.find((x) => x.id === track);
  if (!t) throw new Error(track);
  return gear.unit === 'kg' ? t.inc / 2 : t.inc;
}

describe('the lifters', () => {
  it('mulberry32 is seeded and stays in [0, 1)', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    const xs = Array.from({ length: 1000 }, () => a());
    expect(xs).toEqual(Array.from({ length: 1000 }, () => b()));
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(new Set(xs).size).toBeGreaterThan(990);
  });

  it('a run is repeatable from its seed', () => {
    const a = simulate(FIVE_BY_FIVE, realisticLifter(FIVE_BY_FIVE, 3), WEEKS);
    const b = simulate(FIVE_BY_FIVE, realisticLifter(FIVE_BY_FIVE, 3), WEEKS);
    expect(a.weeks).toEqual(b.weeks);
  });

  it('schedules Mon/Wed/Fri, Mon/Tue/Thu/Fri, and spreads the rest evenly', () => {
    expect(schedule(3)).toEqual([0, 2, 4]);
    expect(schedule(4)).toEqual([0, 1, 3, 4]);
    expect(schedule(1)).toEqual([0]);
    expect(schedule(2)).toEqual([0, 3]);
    expect(schedule(5)).toEqual([0, 1, 2, 4, 5]);
    expect(schedule(6)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('a lifter who never misses keeps the streak all year at every frequency', () => {
    for (let perWeek = 1; perWeek <= 6; perWeek++) {
      const p = customToProgram({ ...defaultCustom(), perWeek });
      const r = simulate(p, perfectLifter(), WEEKS);
      expect(r.sessions).toHaveLength(perWeek * WEEKS);
      expect(r.longestStreak).toBe(r.sessions.length);
      expect(r.weeks.every((w) => w.streak > 0)).toBe(true);
    }
  });

  it('each 52-week run takes well under a second', () => {
    for (const p of BUILT_IN) {
      const t0 = performance.now();
      simulate(p, realisticLifter(p, 9), WEEKS, { gear: KG_GEAR });
      expect(performance.now() - t0).toBeLessThan(500);
    }
  });
});

describe('balance targets (docs/design.md → "Balance")', () => {
  it('1. a lifter who makes every rep on 5×5 adds 5 lb to the squat every workout', () => {
    const r = run(FIVE_BY_FIVE, 'perfect');
    const squats = r.sessions.filter((s) => s.workout.lifts.some((l) => l.track === 'squat'));
    expect(squats).toHaveLength(3 * WEEKS);
    squats.forEach((s, k) => {
      const sets = s.workout.lifts.find((l) => l.track === 'squat')?.sets ?? [];
      expect(sets.every((x) => x.weight === 45 + 5 * k)).toBe(true);
    });
  });

  for (const gear of [LB_GEAR, KG_GEAR]) {
    it(`2. a realistic lifter stalls, deloads 10% after 3 misses and stays within 15% of the true max (${gear.unit})`, () => {
      const lifter = realisticLifter(FIVE_BY_FIVE);
      const r = simulate(FIVE_BY_FIVE, lifter, WEEKS, { gear });
      const step = stepFor(gear.smallest);
      const missesInRow: Record<string, number> = {};
      const caughtUp = new Set<string>();
      let deloads = 0;
      for (const s of r.sessions) {
        for (const l of s.workout.lifts) {
          const made = l.sets.every((x) => x.done >= x.reps);
          missesInRow[l.track] = made ? 0 : (missesInRow[l.track] ?? 0) + 1;
          const from = s.before[l.track]?.weight ?? 0;
          const to = s.after[l.track]?.weight ?? 0;
          if (to < from) {
            deloads++;
            expect(missesInRow[l.track]).toBe(3);
            expect(to).toBe(roundWeight(from * 0.9, 'barbell', step, gear.bar));
            missesInRow[l.track] = 0;
          } else if (!made) {
            expect(to).toBe(from);
            expect(missesInRow[l.track]).toBeLessThan(3);
          }
          // Within 15% once the starting weight has climbed to the lifter's level.
          if (!made) caughtUp.add(l.track);
          if (caughtUp.has(l.track)) {
            const lb = gear.unit === 'kg' ? from * LB_PER_KG : from;
            const max = lifter.trueMax(l.track, s.week);
            expect(Math.abs(lb - max) / max).toBeLessThanOrEqual(0.15);
          }
        }
      }
      for (const t of FIVE_BY_FIVE.tracks) {
        expect(caughtUp.has(t.id)).toBe(true);
        const first = r.weeks.findIndex((w) => (w.misses[t.id] ?? 0) > 0);
        expect(first).toBeLessThan(6);
      }
      expect(deloads).toBeGreaterThan(5 * 4);
    });
  }

  for (const p of [FIVE_THREE_ONE, FIVE_THREE_ONE_BBB]) {
    it(`3. on ${p.id} the squat TM rises 10 lb per 4-week cycle: +130 lb a year`, () => {
      const r = run(p, 'perfect');
      const tm = (w: number) => (w === 0 ? r.start.squat?.weight : r.weeks[w - 1]?.weights.squat);
      expect(tm(0)).toBe(185);
      for (let c = 1; c <= 13; c++) {
        expect(tm(4 * c)).toBe(185 + 10 * c);
        expect(tm(4 * c - 1)).toBe(185 + 10 * (c - 1));
      }
      expect(r.states.squat?.weight).toBe(315);
    });
  }

  for (const gear of [LB_GEAR, KG_GEAR]) {
    it(`4. on Angry Bovine a lifter who makes everything raises every top set every week (${gear.unit})`, () => {
      const r = run(MADCOW, 'perfect', gear);
      let prev: Record<string, number> = {};
      for (const t of MADCOW.tracks) prev[t.id] = r.start[t.id]?.weight ?? 0;
      for (const row of r.weeks) {
        for (const t of MADCOW.tracks)
          expect(row.weights[t.id] ?? 0).toBeGreaterThanOrEqual(
            (prev[t.id] ?? 0) + inc(MADCOW, t.id, gear),
          );
        prev = row.weights;
      }
    });
  }

  for (const p of BUILT_IN) {
    it(`5. on ${p.id} a lifter who skips one week in four restarts the streak and never deloads`, () => {
      const r = run(p, 'skipper');
      const perWeek = schedule(p.perWeek).length;
      expect(r.sessions).toHaveLength(perWeek * 39);
      for (let i = 1; i < r.sessions.length; i++) {
        const s = r.sessions[i];
        const prev = r.sessions[i - 1];
        if (!s || !prev) continue;
        const afterSkip = s.week - prev.week > 1;
        expect(s.streak).toBe(afterSkip ? 1 : prev.streak + 1);
      }
      for (const row of r.weeks) {
        if ((row.week - 1) % 4 === 3) expect(row.streak).toBe(0);
        expect(Object.values(row.deloads).every((n) => n === 0)).toBe(true);
      }
      expect(r.sessions.every((s) => s.changes.every((c) => c.kind !== 'down'))).toBe(true);
      expect(r.longestStreak).toBe(3 * perWeek);
    });
  }
});

describe('engine invariants under the bots', () => {
  it('no weight is ever NaN, negative or under the bar', () => {
    for (const p of BUILT_IN)
      for (const lifter of Object.keys(MAKERS))
        for (const gear of [LB_GEAR, KG_GEAR]) {
          const r = run(p, lifter, gear);
          for (const s of r.sessions) {
            for (const l of s.workout.lifts) {
              const floor = liftById(l.lift).equipment === 'barbell' ? gear.bar : 0;
              for (const x of l.sets) {
                expect(Number.isFinite(x.weight)).toBe(true);
                expect(x.weight).toBeGreaterThanOrEqual(floor);
              }
            }
            for (const t of p.tracks) {
              const w = s.after[t.id]?.weight ?? Number.NaN;
              expect(Number.isFinite(w)).toBe(true);
              expect(w).toBeGreaterThanOrEqual(gear.bar);
            }
          }
        }
  });

  // The engine halves pound increments for kilograms (5 lb ↔ 2.5 kg), so the runs mirror
  // each other in increments, not in converted weight: 2.5 kg is 5.5 lb.
  for (const p of BUILT_IN)
    for (const lifter of ['perfect', 'skipper']) {
      it(`kg mirrors lb on ${p.id} for the ${lifter} lifter`, () => {
        const a = run(p, lifter, LB_GEAR);
        const b = run(p, lifter, KG_GEAR);
        expect(b.sessions.map((s) => s.changes.map((c) => c.kind))).toEqual(
          a.sessions.map((s) => s.changes.map((c) => c.kind)),
        );
        // Angry Bovine's next top is 102.5% of the last, rounded in each unit: allow a few steps.
        const slack = p.id === 'madcow' ? 3 : 0;
        for (let i = 0; i < a.weeks.length; i++)
          for (const t of p.tracks) {
            const ia = ((a.weeks[i]?.weights[t.id] ?? 0) - (a.start[t.id]?.weight ?? 0)) / t.inc;
            const ib =
              ((b.weeks[i]?.weights[t.id] ?? 0) - (b.start[t.id]?.weight ?? 0)) / (t.inc / 2);
            expect(Math.abs(ia - ib)).toBeLessThanOrEqual(slack);
          }
      });
    }

  for (const p of [FIVE_THREE_ONE, FIVE_THREE_ONE_BBB])
    it(`the 4-week wave count advances once per lift session on ${p.id}`, () => {
      for (const lifter of Object.keys(MAKERS)) {
        const r = run(p, lifter);
        for (const s of r.sessions) {
          const day = s.workout.lifts[0]?.track;
          for (const t of p.tracks) {
            const d = (s.after[t.id]?.count ?? 0) - (s.before[t.id]?.count ?? 0);
            expect(d).toBe(t.id === day ? 1 : 0);
          }
        }
        for (const t of p.tracks)
          expect(r.states[t.id]?.count).toBe(
            r.sessions.filter((s) => s.workout.lifts[0]?.track === t.id).length,
          );
      }
    });

  it('an Angry Bovine light day never moves the squat, and the heavy day moves nothing', () => {
    for (const lifter of Object.keys(MAKERS))
      for (const gear of [LB_GEAR, KG_GEAR]) {
        const r = run(MADCOW, lifter, gear);
        for (const s of r.sessions) {
          if (s.dayName === 'LIGHT DAY') {
            expect(s.after.squat).toEqual(s.before.squat);
            expect(s.changes.some((c) => c.track === 'squat')).toBe(false);
          }
          if (s.dayName === 'HEAVY DAY') expect(s.after).toEqual(s.before);
        }
      }
  });
});

describe('docs/balance.md', () => {
  it('holds the tables tools/balance.mjs generates (run `node tools/balance.mjs --write`)', () => {
    const doc = readFileSync(new URL('../../docs/balance.md', import.meta.url), 'utf8');
    expect(doc).toContain(balanceTables(BUILT_IN, LB_GEAR));
    expect(doc).toContain(balanceTables(BUILT_IN, KG_GEAR));
  });
});
