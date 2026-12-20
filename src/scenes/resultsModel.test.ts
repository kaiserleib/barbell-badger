import { describe, expect, it } from 'vitest';
import { MINT, PINK, UI } from '../gfx/palette';
import {
  finishWorkout,
  FIVE_BY_FIVE,
  MADCOW,
  newTrackState,
  startStates,
  startWorkout,
  type Attendance,
  type Change,
  type Gear,
  type LogEntry,
} from '../lift';
import type { Finished } from '../meta';
import {
  changeLines,
  deloadLift,
  setsOutcome,
  streakShown,
  timeString,
  verdict,
} from './resultsModel';

const GEAR: Gear = { unit: 'lb', bar: 45, smallest: 2.5 };

const att = (streak: number, lost = 0): Attendance => ({
  streak,
  lost,
  overdue: lost > 0 ? 3 : 0,
  since: 2,
  total: 30,
});

const entry = (done: number[], changes: Change[] = []): LogEntry => ({
  at: 0,
  day: 0,
  program: '5x5',
  dayName: 'WORKOUT A',
  unit: 'lb',
  lifts: [{ lift: 'squat', sets: done.map((d) => ({ weight: 185, reps: 5, done: d })) }],
  changes,
});

const finished = (e: LogEntry, o: Partial<Finished> = {}): Finished => ({
  entry: e,
  before: att(30),
  after: att(31),
  milestone: 0,
  started: 0,
  ...o,
});

const up = (track: string, from: number, to: number): Change => ({
  track,
  lift: track,
  from,
  to,
  kind: 'up',
});

describe('setsOutcome', () => {
  it('reads made, missed and partial', () => {
    expect(setsOutcome(entry([5, 5, 5]))).toBe('made');
    expect(setsOutcome(entry([5, 4, -1]))).toBe('missed');
    expect(setsOutcome(entry([5, 5, -1]))).toBe('partial');
    expect(setsOutcome(entry([-1, -1]))).toBe('partial');
    expect(setsOutcome(entry([]))).toBe('partial');
  });

  it('counts a range set as made at its bottom', () => {
    const e = entry([]);
    e.lifts = [{ lift: 'curl', sets: [{ weight: 30, reps: 8, max: 12, done: 8 }] }];
    expect(setsOutcome(e)).toBe('made');
  });
});

describe('verdict', () => {
  it('a clean workout: finishMade, flexing for 3 s, cheer', () => {
    const v = verdict(finished(entry([5, 5, 5])));
    expect(v).toMatchObject({ mood: 'finishMade', base: 'idle', pose: 'flex', poseFor: 3 });
    expect(v.cheer).toBe(true);
  });

  it('a short set: finishMissed, idle, no cheer', () => {
    const v = verdict(finished(entry([5, 5, 3])));
    expect(v).toMatchObject({ mood: 'finishMissed', base: 'idle', cheer: false });
    expect(v.pose).toBeUndefined();
  });

  it('sets left empty and none short: finishPartial, smug', () => {
    expect(verdict(finished(entry([5, -1, -1])))).toMatchObject({
      mood: 'finishPartial',
      base: 'smug',
      cheer: false,
    });
  });

  it('missed beats partial', () => {
    expect(verdict(finished(entry([3, -1]))).mood).toBe('finishMissed');
  });

  it('back after a miss: comeback, ahead of how the sets went', () => {
    const v = verdict(finished(entry([5, 4]), { before: att(0, 12), after: att(1) }));
    expect(v).toMatchObject({ mood: 'comeback', base: 'idle', cheer: false });
    expect(verdict(finished(entry([5, 5]), { before: att(0, 12) })).cheer).toBe(true);
  });

  it('a first workout ever is not a comeback', () => {
    const before: Attendance = { streak: 0, lost: 0, overdue: 0, since: -1, total: 0 };
    expect(verdict(finished(entry([5]), { before })).mood).toBe('finishMade');
  });

  it('a milestone beats everything, flexes, and cheers even with misses', () => {
    const v = verdict(
      finished(entry([5, 2]), { before: att(0, 4), after: att(30), milestone: 30 }),
    );
    expect(v).toMatchObject({ mood: 'milestone', n: 30, base: 'flex', cheer: true });
  });
});

describe('changeLines', () => {
  it('formats each change with its color', () => {
    const e = entry(
      [5],
      [
        up('squat', 135, 140),
        { track: 'bench', lift: 'bench', from: 95, to: 95, kind: 'same' },
        { track: 'row', lift: 'row', from: 100, to: 90, kind: 'down' },
        { track: 'ohp', lift: 'ohp', from: 65, to: 65, kind: 'skip' },
      ],
    );
    const l = changeLines(e);
    expect(l.map((x) => [x.value, x.delta, x.color])).toEqual([
      ['135 → 140 LB', '+5', MINT.base],
      ['95 → 95 LB', '', UI.textDim],
      ['100 → 90 LB', '-10', PINK.light],
      ['SKIPPED', '', UI.textDim],
    ]);
    expect(l[0]?.name).toBe('SQUAT');
    expect(deloadLift(l)).toBe(l[2]?.name);
  });

  it('kilograms, fractions and bodyweight', () => {
    const e = { ...entry([5], [up('squat', 60, 62.5), up('pullup', 0, 2.5)]), unit: 'kg' as const };
    expect(changeLines(e).map((x) => x.value)).toEqual(['60 → 62.5 KG', 'BW → 2.5 KG']);
    expect(changeLines(e)[0]?.delta).toBe('+2.5');
  });

  it('a track listed twice is one line, with its last change, where it first appeared', () => {
    const e = entry(
      [5],
      [
        up('squat', 135, 140),
        up('bench', 95, 100),
        { track: 'squat', lift: 'squat', from: 140, to: 140, kind: 'same' },
      ],
    );
    const l = changeLines(e);
    expect(l.map((x) => x.track)).toEqual(['squat', 'bench']);
    expect(l[0]).toMatchObject({ kind: 'same', value: '140 → 140 LB' });
  });

  it('5×5 squat is one track across both days: one line a workout', () => {
    let states = startStates(FIVE_BY_FIVE, GEAR);
    for (const day of [0, 1]) {
      const w = startWorkout(FIVE_BY_FIVE, day, states, GEAR, 0);
      w.lifts.forEach((l) => l.sets.forEach((s) => (s.done = s.reps)));
      const r = finishWorkout(FIVE_BY_FIVE, states, w, GEAR, 1, day);
      states = r.states;
      const squat = changeLines(r.entry).filter((x) => x.track === 'squat');
      expect(squat).toHaveLength(1);
    }
    expect(states.squat?.weight).toBe(55);
  });

  it("Angry Bovine's light day lists squat with no change, so it isn't a line", () => {
    const states = startStates(MADCOW, GEAR);
    const w = startWorkout(MADCOW, 1, states, GEAR, 0);
    w.lifts.forEach((l) => l.sets.forEach((s) => (s.done = s.reps)));
    const r = finishWorkout(MADCOW, states, w, GEAR, 1, 0);
    expect(w.lifts.map((l) => l.track)).toContain('squat');
    expect(changeLines(r.entry).map((x) => x.track)).toEqual(['ohp', 'deadlift']);
  });

  it('a deload from the engine is named by the deload line', () => {
    const states = {
      ...startStates(FIVE_BY_FIVE, GEAR),
      squat: { ...newTrackState(200), fails: 2 },
    };
    const w = startWorkout(FIVE_BY_FIVE, 0, states, GEAR, 0);
    w.lifts.forEach((l, li) => l.sets.forEach((s) => (s.done = li === 0 ? 3 : s.reps)));
    const r = finishWorkout(FIVE_BY_FIVE, states, w, GEAR, 1, 0);
    const l = changeLines(r.entry);
    expect(l[0]).toMatchObject({ kind: 'down', value: '200 → 180 LB', delta: '-20' });
    expect(deloadLift(l)).toBe('SQUAT');
    expect(deloadLift(changeLines(entry([5], [up('squat', 1, 2)])))).toBeNull();
  });
});

describe('timeString', () => {
  it('minutes and seconds, then hours', () => {
    expect(timeString(0, (47 * 60 + 12) * 1000)).toBe('TIME 47:12');
    expect(timeString(1000, 1000 + 5_400)).toBe('TIME 0:05');
    expect(timeString(0, (3600 + 5 * 60 + 9) * 1000 + 999)).toBe('TIME 1:05:09');
    expect(timeString(5000, 0)).toBe('TIME 0:00');
  });
});

describe('streakShown', () => {
  it('counts from before to after over the duration', () => {
    expect(streakShown(30, 31, -0.1, 0.8)).toBe(30);
    expect(streakShown(30, 31, 0.4, 0.8)).toBe(30);
    expect(streakShown(30, 31, 0.8, 0.8)).toBe(31);
    expect(streakShown(0, 10, 0.4, 0.8)).toBeGreaterThan(0);
    expect(streakShown(0, 10, 0.4, 0.8)).toBeLessThan(10);
    expect(streakShown(5, 1, 0, 0.8)).toBe(1);
  });
});
