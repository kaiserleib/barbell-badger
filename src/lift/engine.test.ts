import { describe, expect, it } from 'vitest';
import {
  attendance,
  customToProgram,
  defaultCustom,
  FIVE_BY_FIVE,
  FIVE_THREE_ONE,
  FIVE_THREE_ONE_BBB,
  finishWorkout,
  MADCOW,
  newTrackState,
  normalizeCustom,
  platesPerSide,
  prescribe,
  progress,
  roundTo,
  startStates,
  startWorkout,
  summarize,
  tapSet,
  trackOf,
  waveWeek,
  withDone,
  withTrackWeight,
  type Gear,
  type Program,
  type TrackState,
  type WorkSet,
  type Workout,
} from '.';

const LB: Gear = { unit: 'lb', bar: 45, smallest: 2.5 };
const KG: Gear = { unit: 'kg', bar: 20, smallest: 1.25 };

function doAll(sets: WorkSet[], extra = 0): WorkSet[] {
  return sets.map((s) => ({ ...s, done: s.reps + extra }));
}

function slotOf(p: Program, day: number, i: number) {
  const s = p.days[day]?.slots[i];
  if (!s) throw new Error('no slot');
  return s;
}

function run(
  p: Program,
  day: number,
  i: number,
  state: TrackState,
  gear: Gear,
  made: boolean | number,
) {
  const slot = slotOf(p, day, i);
  const sets = prescribe(slot, state, gear);
  const done =
    made === true
      ? doAll(sets)
      : made === false
        ? sets.map((s, j) => ({ ...s, done: j === 0 ? s.reps - 1 : s.reps }))
        : doAll(sets, made);
  return progress(slot, trackOf(p, slot), state, done, gear);
}

describe('5×5 Linear', () => {
  it('prescribes five sets of five at the working weight', () => {
    const sets = prescribe(slotOf(FIVE_BY_FIVE, 0, 0), newTrackState(135), LB);
    expect(sets).toHaveLength(5);
    expect(sets.every((s) => s.weight === 135 && s.reps === 5 && s.done === -1)).toBe(true);
    expect(prescribe(slotOf(FIVE_BY_FIVE, 1, 2), newTrackState(185), LB)).toHaveLength(1);
  });

  it('adds 5 lb on a clean workout and 10 lb on the deadlift', () => {
    expect(run(FIVE_BY_FIVE, 0, 0, newTrackState(135), LB, true).state.weight).toBe(140);
    expect(run(FIVE_BY_FIVE, 1, 2, newTrackState(185), LB, true).state.weight).toBe(195);
  });

  it('uses half the increment in kilograms', () => {
    expect(run(FIVE_BY_FIVE, 0, 0, newTrackState(60), KG, true).state.weight).toBe(62.5);
  });

  it('repeats a missed weight and deloads 10% after three misses running', () => {
    let st = newTrackState(200);
    st = run(FIVE_BY_FIVE, 0, 0, st, LB, false).state;
    expect(st).toMatchObject({ weight: 200, fails: 1 });
    st = run(FIVE_BY_FIVE, 0, 0, st, LB, false).state;
    const third = run(FIVE_BY_FIVE, 0, 0, st, LB, false);
    expect(third.state).toMatchObject({ weight: 180, fails: 0 });
    expect(third.change.kind).toBe('down');
  });

  it('a clean workout clears the misses', () => {
    let st = run(FIVE_BY_FIVE, 0, 0, newTrackState(200), LB, false).state;
    st = run(FIVE_BY_FIVE, 0, 0, st, LB, true).state;
    expect(st).toMatchObject({ weight: 205, fails: 0 });
  });

  it('never deloads below the empty bar', () => {
    let st = newTrackState(45);
    for (let i = 0; i < 3; i++) st = run(FIVE_BY_FIVE, 0, 0, st, LB, false).state;
    expect(st.weight).toBe(45);
  });

  it('leaves a lift that was not touched alone', () => {
    const slot = slotOf(FIVE_BY_FIVE, 0, 0);
    const st = { ...newTrackState(135), fails: 2 };
    const r = progress(slot, trackOf(FIVE_BY_FIVE, slot), st, prescribe(slot, st, LB), LB);
    expect(r.state).toBe(st);
    expect(r.change.kind).toBe('skip');
  });
});

describe('Angry Bovine', () => {
  it('ramps Monday in 12.5% steps to the top set', () => {
    const sets = prescribe(slotOf(MADCOW, 0, 0), newTrackState(200), LB);
    expect(sets.map((s) => s.weight)).toEqual([100, 125, 150, 175, 200]);
  });

  it('keeps Wednesday squat light, at Monday’s third set', () => {
    const sets = prescribe(slotOf(MADCOW, 1, 0), newTrackState(200), LB);
    expect(sets.map((s) => s.weight)).toEqual([100, 125, 150, 150]);
  });

  it('Friday hits a triple 2.5% over the top and a back-off eight', () => {
    const sets = prescribe(slotOf(MADCOW, 2, 0), newTrackState(200), LB);
    expect(sets.map((s) => [s.weight, s.reps])).toEqual([
      [100, 5],
      [125, 5],
      [150, 5],
      [175, 5],
      [205, 3],
      [150, 8],
    ]);
  });

  it('a made Friday sets next week’s top to the triple; Monday moves nothing', () => {
    expect(run(MADCOW, 0, 0, newTrackState(200), LB, true).state.weight).toBe(200);
    expect(run(MADCOW, 2, 0, newTrackState(200), LB, true).state.weight).toBe(205);
    expect(run(MADCOW, 2, 0, newTrackState(300), LB, true).state.weight).toBe(305);
  });

  it('Wednesday presses and pulls move up by their increment', () => {
    expect(run(MADCOW, 1, 1, newTrackState(95), LB, true).state.weight).toBe(100);
  });

  it('two missed Fridays deload 10%', () => {
    let st = run(MADCOW, 2, 0, newTrackState(300), LB, false).state;
    expect(st.weight).toBe(300);
    st = run(MADCOW, 2, 0, st, LB, false).state;
    expect(st.weight).toBe(270);
  });
});

describe('the 4-week wave', () => {
  const press = slotOf(FIVE_THREE_ONE, 0, 0);

  it('runs the four weeks off the training max', () => {
    let st = newTrackState(200);
    const weeks: number[][] = [];
    for (let w = 0; w < 4; w++) {
      expect(waveWeek(press, st)).toBe(w);
      const sets = prescribe(press, st, LB);
      weeks.push(sets.map((s) => s.weight));
      if (w < 3) expect(sets[2]?.amrap).toBe(true);
      st = progress(press, trackOf(FIVE_THREE_ONE, press), st, doAll(sets), LB).state;
    }
    expect(weeks).toEqual([
      [130, 150, 170],
      [140, 160, 180],
      [150, 170, 190],
      [80, 100, 120],
    ]);
    expect(st).toMatchObject({ weight: 205, count: 4, short: false });
  });

  it('adds 10 lb on lower-body lifts', () => {
    const squat = slotOf(FIVE_THREE_ONE, 3, 0);
    let st = newTrackState(300);
    for (let w = 0; w < 4; w++) st = run(FIVE_THREE_ONE, 3, 0, st, LB, true).state;
    expect(squat.track).toBe('squat');
    expect(st.weight).toBe(310);
  });

  it('a short AMRAP in the cycle cuts the training max 10% at its end', () => {
    let st = newTrackState(200);
    st = run(FIVE_THREE_ONE, 0, 0, st, LB, false).state;
    expect(st).toMatchObject({ weight: 200, short: true, count: 1 });
    for (let w = 1; w < 4; w++) st = run(FIVE_THREE_ONE, 0, 0, st, LB, true).state;
    expect(st).toMatchObject({ weight: 180, short: false, count: 4 });
  });

  it('the 5×10 runs at half the training max and moves nothing', () => {
    const r = finishOne(FIVE_THREE_ONE_BBB, 0, { ohp: newTrackState(100) });
    expect(r.workout.lifts[1]?.sets.map((s) => [s.weight, s.reps])).toEqual(
      Array(5).fill([50, 10]),
    );
    expect(r.entry.changes).toHaveLength(1);
    expect(r.states.ohp?.count).toBe(1);
  });
});

function finishOne(p: Program, day: number, states: Record<string, TrackState>) {
  let w: Workout = startWorkout(p, day, states, LB, 0);
  w.lifts.forEach((l, li) => l.sets.forEach((s, si) => (w = withDone(w, li, si, s.reps))));
  const r = finishWorkout(p, states, w, LB, 1, 100);
  return { ...r, workout: w };
}

describe('rep ranges', () => {
  const custom = customToProgram({
    perWeek: 3,
    days: [{ name: 'A', slots: [{ lift: 'db_row', sets: 3, min: 8, max: 12, inc: 5 }] }],
  });

  it('moves up only when every set reaches the top of the range', () => {
    const slot = slotOf(custom, 0, 0);
    const sets = prescribe(slot, newTrackState(40), LB);
    expect(sets[0]).toMatchObject({ reps: 8, max: 12, weight: 40 });
    const some = sets.map((s, i) => ({ ...s, done: i === 2 ? 10 : 12 }));
    expect(progress(slot, trackOf(custom, slot), newTrackState(40), some, LB).state.weight).toBe(
      40,
    );
    const all = sets.map((s) => ({ ...s, done: 12 }));
    expect(progress(slot, trackOf(custom, slot), newTrackState(40), all, LB).state.weight).toBe(45);
  });
});

describe('tapping a set', () => {
  const set = (o: Partial<WorkSet>): WorkSet => ({ weight: 100, reps: 5, done: -1, ...o });

  it('counts a fixed set down from its target, then empties it', () => {
    const seen: number[] = [];
    let s = set({});
    for (let i = 0; i < 7; i++) {
      s = { ...s, done: tapSet(s) };
      seen.push(s.done);
    }
    expect(seen).toEqual([5, 4, 3, 2, 1, 0, -1]);
  });

  it('starts a range set at the top', () => {
    expect(tapSet(set({ reps: 8, max: 12 }))).toBe(12);
  });

  it('counts an AMRAP set up, then wraps through the short counts to empty', () => {
    let s = set({ reps: 3, amrap: true });
    s = { ...s, done: tapSet(s) };
    expect(s.done).toBe(3);
    s = { ...s, done: tapSet(s) };
    expect(s.done).toBe(4);
    s = { ...s, done: 18 };
    expect(tapSet(s)).toBe(0);
    expect(tapSet({ ...s, done: 1 })).toBe(2);
    expect(tapSet({ ...s, done: 2 })).toBe(-1);
  });
});

describe('workouts', () => {
  it('starts on the right day, wrapping, with weights from the tracks', () => {
    const states = startStates(FIVE_BY_FIVE, LB);
    const w = startWorkout(FIVE_BY_FIVE, 3, states, LB, 0);
    expect(w.dayName).toBe('WORKOUT B');
    expect(w.lifts.map((l) => l.lift)).toEqual(['squat', 'ohp', 'deadlift']);
    expect(w.lifts[2]?.sets[0]?.weight).toBe(95);
  });

  it('finishes into new weights and a log entry', () => {
    const states = startStates(FIVE_BY_FIVE, LB);
    const r = finishOne(FIVE_BY_FIVE, 0, states);
    expect(r.states.squat?.weight).toBe(50);
    expect(r.entry.changes.map((c) => [c.lift, c.from, c.to])).toEqual([
      ['squat', 45, 50],
      ['bench', 45, 50],
      ['row', 65, 70],
    ]);
    expect(r.entry.lifts[0]?.sets).toHaveLength(5);
  });

  it('re-prescribes a lift from a new weight and keeps its marks', () => {
    const states = startStates(MADCOW, LB);
    let w = startWorkout(MADCOW, 0, states, LB, 0);
    w = withDone(w, 0, 0, 5);
    w = withTrackWeight(w, MADCOW, 0, newTrackState(200), LB);
    expect(w.lifts[0]?.sets.map((s) => s.weight)).toEqual([100, 125, 150, 175, 200]);
    expect(w.lifts[0]?.sets[0]?.done).toBe(5);
  });

  it('summarizes sets', () => {
    expect(summarize(prescribe(slotOf(FIVE_BY_FIVE, 0, 0), newTrackState(185), LB))).toBe(
      '5×5 185',
    );
    expect(summarize(prescribe(slotOf(MADCOW, 0, 0), newTrackState(200), LB))).toBe(
      '5 SETS TO 200',
    );
    // A bodyweight lift with nothing added reads "BW", never "0".
    expect(summarize([0, 0, 0].map((weight) => ({ weight, reps: 10, done: -1 })))).toBe('3×10 BW');
  });
});

describe('units and plates', () => {
  it('rounds to the step', () => {
    expect(roundTo(137.4, 5)).toBe(135);
    expect(roundTo(137.5, 5)).toBe(135);
    expect(roundTo(138, 5)).toBe(140);
    expect(roundTo(61.3, 2.5)).toBe(62.5);
  });

  it('starts kilogram users on rounded kilograms', () => {
    const st = startStates(FIVE_BY_FIVE, KG);
    expect(st.squat?.weight).toBe(20);
    expect(st.deadlift?.weight).toBe(42.5);
  });

  it('loads plates heaviest first', () => {
    expect(platesPerSide(185, 45, 'lb', 2.5)).toEqual({ plates: [45, 25], rest: 0 });
    expect(platesPerSide(137.5, 45, 'lb', 1.25)).toEqual({ plates: [45, 1.25], rest: 0 });
    expect(platesPerSide(45, 45, 'lb', 2.5).plates).toEqual([]);
    expect(platesPerSide(100, 20, 'kg', 1.25)).toEqual({ plates: [25, 15], rest: 0 });
    expect(platesPerSide(51, 45, 'lb', 2.5)).toEqual({ plates: [2.5], rest: 0.5 });
  });
});

describe('attendance', () => {
  it('counts a streak of on-time workouts', () => {
    expect(attendance([1, 3, 5, 8, 10], 10, 3)).toMatchObject({ streak: 5, overdue: 0, since: 0 });
  });

  it('breaks the streak on a gap past the limit', () => {
    expect(attendance([1, 3, 8, 10], 11, 3)).toMatchObject({ streak: 2 });
  });

  it('reports how late the next workout is and the streak that was lost', () => {
    expect(attendance([1, 3, 5], 12, 3)).toMatchObject({
      streak: 0,
      lost: 3,
      overdue: 4,
      since: 7,
    });
  });

  it('allows a longer gap for a two-day program', () => {
    expect(attendance([1, 6], 6, 2).streak).toBe(2);
    expect(attendance([1, 7], 7, 2).streak).toBe(1);
  });

  it('is empty before the first workout', () => {
    expect(attendance([], 5, 3)).toEqual({ streak: 0, lost: 0, overdue: 0, since: -1, total: 0 });
  });
});

describe('custom routines', () => {
  it('shares one track per lift across days', () => {
    const p = customToProgram(defaultCustom());
    expect(p.tracks.filter((t) => t.lift === 'squat')).toHaveLength(1);
    expect(p.days[0]?.slots[0]?.track).toBe(p.days[1]?.slots[0]?.track);
    expect(p.days[0]?.slots[2]?.scheme.kind).toBe('range');
  });

  it('repairs a stored routine', () => {
    const c = normalizeCustom({
      perWeek: 9,
      days: [{ name: 'LEGS', slots: [{ lift: 'squat', sets: 99, min: 5, max: 3 }, {}] }],
    });
    expect(c.perWeek).toBe(7);
    expect(c.days[0]?.slots).toEqual([{ lift: 'squat', sets: 10, min: 5, max: 5, inc: 5 }]);
    expect(normalizeCustom(null).days.length).toBeGreaterThan(0);
  });
});
