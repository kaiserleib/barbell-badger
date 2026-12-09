// The progression engine: today's sets from a slot and its track, and the track's next
// state from what was done. Pure, so the scripted lifters in tests/sim can run a program
// for a simulated year in milliseconds.
import { liftById } from './library';
import type {
  Change,
  PctSet,
  Program,
  Rule,
  Slot,
  Track,
  TrackState,
  Unit,
  WorkSet,
} from './types';
import { incIn, roundWeight, startIn, stepFor } from './units';

/** The user's equipment, which decides rounding. */
export interface Gear {
  unit: Unit;
  bar: number;
  smallest: number;
}

export function newTrackState(weight: number): TrackState {
  return { weight, fails: 0, count: 0, short: false };
}

/** Starting states for every track, from the program's defaults. */
export function startStates(program: Program, gear: Gear): Record<string, TrackState> {
  const out: Record<string, TrackState> = {};
  const step = stepFor(gear.smallest);
  for (const t of program.tracks) {
    const lift = liftById(t.lift);
    out[t.id] = newTrackState(
      roundWeight(startIn(gear.unit, t.start, step), lift.equipment, step, gear.bar),
    );
  }
  return out;
}

function round(w: number, lift: string, gear: Gear): number {
  return roundWeight(w, liftById(lift).equipment, stepFor(gear.smallest), gear.bar);
}

function pctSets(sets: readonly PctSet[], weight: number, lift: string, gear: Gear): WorkSet[] {
  return sets.map((s) => {
    const set: WorkSet = { weight: round(weight * s.pct, lift, gear), reps: s.reps, done: -1 };
    if (s.amrap) set.amrap = true;
    return set;
  });
}

/** The week of a wave this track is on: 0-based, counted per track so a skipped day costs nothing. */
export function waveWeek(slot: Slot, state: TrackState): number {
  if (slot.scheme.kind !== 'wave') return 0;
  return state.count % slot.scheme.weeks.length;
}

/** Today's sets for a slot. */
export function prescribe(slot: Slot, state: TrackState, gear: Gear): WorkSet[] {
  const s = slot.scheme;
  const w = state.weight;
  switch (s.kind) {
    case 'straight':
      return Array.from({ length: s.sets }, () => {
        const set: WorkSet = { weight: w, reps: s.reps, done: -1 };
        if (s.amrap) set.amrap = true;
        return set;
      });
    case 'range':
      return Array.from({ length: s.sets }, () => ({
        weight: w,
        reps: s.min,
        max: s.max,
        done: -1,
      }));
    case 'ramp':
      return pctSets(s.sets, w, slot.lift, gear);
    case 'wave':
      return pctSets(s.weeks[waveWeek(slot, state)] ?? [], w, slot.lift, gear);
    case 'percent':
      return Array.from({ length: s.sets }, () => ({
        weight: round(w * s.pct, slot.lift, gear),
        reps: s.reps,
        done: -1,
      }));
  }
}

/** A set counts as made when its reps reach the target (the bottom of a range, an AMRAP's minimum). */
export function setMade(set: WorkSet): boolean {
  return set.done >= set.reps;
}

export function slotTouched(sets: readonly WorkSet[]): boolean {
  return sets.some((s) => s.done >= 0);
}

export function slotMade(sets: readonly WorkSet[]): boolean {
  return sets.length > 0 && sets.every(setMade);
}

function deloaded(w: number, rule: { deload: number }, lift: string, gear: Gear): number {
  return round(w * (1 - rule.deload), lift, gear);
}

function inc(track: Track | undefined, gear: Gear): number {
  return incIn(gear.unit, track?.inc ?? 5);
}

function kindOf(from: number, to: number): Change['kind'] {
  return to > from ? 'up' : to < from ? 'down' : 'same';
}

/**
 * The track's next state after a slot is logged. A slot with no set marked was skipped:
 * nothing moves. `sets` are what was done, at the weights actually lifted.
 */
export function progress(
  slot: Slot,
  track: Track | undefined,
  state: TrackState,
  sets: readonly WorkSet[],
  gear: Gear,
): { state: TrackState; change: Change } {
  const from = state.weight;
  const base = { track: slot.track, lift: slot.lift, from };
  if (!slotTouched(sets)) {
    return { state, change: { ...base, to: from, kind: 'skip' } };
  }
  const next = applyRule(slot.rule, slot, track, state, sets, gear);
  return { state: next, change: { ...base, to: next.weight, kind: kindOf(from, next.weight) } };
}

function applyRule(
  rule: Rule,
  slot: Slot,
  track: Track | undefined,
  state: TrackState,
  sets: readonly WorkSet[],
  gear: Gear,
): TrackState {
  const made = slotMade(sets);
  const w = state.weight;
  switch (rule.kind) {
    case 'none':
      return state;
    case 'linear': {
      if (made) return { ...state, weight: round(w + inc(track, gear), slot.lift, gear), fails: 0 };
      const fails = state.fails + 1;
      if (fails >= rule.failLimit)
        return { ...state, weight: deloaded(w, rule, slot.lift, gear), fails: 0 };
      return { ...state, fails };
    }
    case 'double': {
      const top = sets.every((s) => s.done >= (s.max ?? s.reps));
      if (top) return { ...state, weight: round(w + inc(track, gear), slot.lift, gear), fails: 0 };
      return state;
    }
    case 'advance': {
      if (made) {
        const heaviest = Math.max(...sets.map((s) => s.weight));
        const next = Math.max(
          round(heaviest, slot.lift, gear),
          round(w + inc(track, gear), slot.lift, gear),
        );
        return { ...state, weight: next, fails: 0 };
      }
      const fails = state.fails + 1;
      if (fails >= rule.failLimit)
        return { ...state, weight: deloaded(w, rule, slot.lift, gear), fails: 0 };
      return { ...state, fails };
    }
    case 'cycle': {
      const weeks = slot.scheme.kind === 'wave' ? slot.scheme.weeks.length : 1;
      const short = state.short || !made;
      const count = state.count + 1;
      if (count % weeks !== 0) return { ...state, count, short };
      const weight = short
        ? deloaded(w, rule, slot.lift, gear)
        : round(w + inc(track, gear), slot.lift, gear);
      return { ...state, count, short: false, weight };
    }
  }
}

/** The track a slot uses, from the program. */
export function trackOf(program: Program, slot: Slot): Track | undefined {
  return program.tracks.find((t) => t.id === slot.track);
}

/** Rest after a set, by how it went: seconds. */
export function restFor(set: WorkSet, rest: { easy: number; hard: number; fail: number }): number {
  if (set.done < set.reps) return rest.fail;
  if (set.amrap || (set.max !== undefined && set.done >= set.max)) return rest.hard;
  return set.reps <= 3 ? rest.hard : rest.easy;
}
