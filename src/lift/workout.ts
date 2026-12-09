// A workout in progress, and finishing it. Pure: the save layer (src/meta) stores the
// results and the scenes draw them.
import { prescribe, progress, trackOf, type Gear } from './engine';
import type { Change, Program, TrackState, WorkLift, WorkSet } from './types';

export interface Workout {
  program: string;
  day: number;
  dayName: string;
  /** ms since the epoch. */
  started: number;
  lifts: WorkLift[];
  /** When the rest clock started (ms), or 0 for no clock. */
  restFrom: number;
  /** Seconds the rest clock counts to. */
  restFor: number;
}

export interface LoggedSet {
  weight: number;
  reps: number;
  done: number;
  max?: number;
  amrap?: boolean;
}

export interface LoggedLift {
  lift: string;
  sets: LoggedSet[];
}

export interface LogEntry {
  /** ms since the epoch, when it was finished. */
  at: number;
  /** Local calendar day (src/lift/streak.ts → dayNumber). */
  day: number;
  program: string;
  dayName: string;
  unit: 'lb' | 'kg';
  lifts: LoggedLift[];
  changes: Change[];
}

export function startWorkout(
  program: Program,
  dayIndex: number,
  states: Readonly<Record<string, TrackState>>,
  gear: Gear,
  now: number,
): Workout {
  const di = ((dayIndex % program.days.length) + program.days.length) % program.days.length;
  const day = program.days[di];
  const lifts: WorkLift[] = (day?.slots ?? []).map((slot, i) => ({
    slot: i,
    lift: slot.lift,
    track: slot.track,
    sets: prescribe(
      slot,
      states[slot.track] ?? { weight: 0, fails: 0, count: 0, short: false },
      gear,
    ),
  }));
  return {
    program: program.id,
    day: di,
    dayName: day?.name ?? '',
    started: now,
    lifts,
    restFrom: 0,
    restFor: 0,
  };
}

/** The highest count an open-ended set's taps run to before wrapping to 0. */
export const AMRAP_CAP = 15;

/**
 * The next `done` for a tap on a set. A fixed set counts down from its target, as on paper:
 * empty, 5, 4, … 0, empty. A range set does the same from the top of its range. An AMRAP
 * set counts up from its minimum to minimum + AMRAP_CAP, then 0 up to the minimum, then empty.
 */
export function tapSet(set: WorkSet): number {
  const d = set.done;
  if (set.amrap) {
    if (d < 0) return set.reps;
    if (d >= set.reps) return d >= set.reps + AMRAP_CAP ? 0 : d + 1;
    return d + 1 >= set.reps ? -1 : d + 1;
  }
  const top = set.max ?? set.reps;
  if (d < 0) return top;
  return d === 0 ? -1 : d - 1;
}

/** A copy of the workout with one set's `done` replaced. */
export function withDone(w: Workout, lift: number, set: number, done: number): Workout {
  return {
    ...w,
    lifts: w.lifts.map((l, li) =>
      li !== lift ? l : { ...l, sets: l.sets.map((s, si) => (si !== set ? s : { ...s, done })) },
    ),
  };
}

/** Re-prescribes one lift's sets from a new track weight, keeping what was marked. */
export function withTrackWeight(
  w: Workout,
  program: Program,
  lift: number,
  state: TrackState,
  gear: Gear,
): Workout {
  const target = w.lifts[lift];
  if (!target) return w;
  const slot = program.days[w.day]?.slots[target.slot];
  if (!slot) return w;
  const fresh = prescribe(slot, state, gear);
  return {
    ...w,
    lifts: w.lifts.map((l) => {
      if (l.track !== target.track) return l;
      const s2 = program.days[w.day]?.slots[l.slot];
      if (!s2) return l;
      const sets = (l === target ? fresh : prescribe(s2, state, gear)).map((s, i) => ({
        ...s,
        done: l.sets[i]?.done ?? -1,
      }));
      return { ...l, sets };
    }),
  };
}

export function setsDone(w: Workout): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const l of w.lifts) {
    for (const s of l.sets) {
      total++;
      if (s.done >= 0) done++;
    }
  }
  return { done, total };
}

/**
 * Logs the workout: every slot's rule runs in order against the track states, and the
 * entry records what was done and what moved. Slots that leave their track alone by rule
 * (warm-ups, 5×10 at half) report no change.
 */
export function finishWorkout(
  program: Program,
  states: Readonly<Record<string, TrackState>>,
  w: Workout,
  gear: Gear,
  now: number,
  day: number,
): { states: Record<string, TrackState>; entry: LogEntry } {
  const next: Record<string, TrackState> = { ...states };
  const changes: Change[] = [];
  const slots = program.days[w.day]?.slots ?? [];
  for (const l of w.lifts) {
    const slot = slots[l.slot];
    const st = next[l.track];
    if (!slot || !st) continue;
    const r = progress(slot, trackOf(program, slot), st, l.sets, gear);
    next[l.track] = r.state;
    if (slot.rule.kind !== 'none') changes.push(r.change);
  }
  const entry: LogEntry = {
    at: now,
    day,
    program: program.id,
    dayName: w.dayName,
    unit: gear.unit,
    lifts: w.lifts.map((l) => ({
      lift: l.lift,
      sets: l.sets.map((s) => {
        const o: LoggedSet = { weight: s.weight, reps: s.reps, done: s.done };
        if (s.max !== undefined) o.max = s.max;
        if (s.amrap) o.amrap = true;
        return o;
      }),
    })),
    changes,
  };
  return { states: next, entry };
}

/** "5×5 185", "3×8-12 40", "3×10 BW": a lift's sets in one short phrase ("BW" for a weight of 0). */
export function summarize(
  sets: readonly { weight: number; reps: number; max?: number; amrap?: boolean }[],
): string {
  if (sets.length === 0) return '';
  const top = Math.max(...sets.map((s) => s.weight));
  const same = sets.every((s) => s.weight === sets[0]?.weight && s.reps === sets[0]?.reps);
  const first = sets[0] as (typeof sets)[number];
  const reps =
    first.max !== undefined
      ? `${first.reps}-${first.max}`
      : `${first.reps}${first.amrap ? '+' : ''}`;
  if (same) return `${sets.length}×${reps} ${fmt(top)}`;
  return `${sets.length} SETS TO ${fmt(top)}`;
}

function fmt(w: number): string {
  return w > 0 ? String(+w.toFixed(2)) : 'BW';
}
