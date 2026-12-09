import type { DebugSaveId } from '../debug/flags';
import {
  dayNumber,
  finishWorkout,
  FIVE_BY_FIVE,
  newTrackState,
  startWorkout,
  type Gear,
  type LogEntry,
  type TrackState,
} from '../lift';
import { createDefaultSave, type SaveData } from '../meta';

const DAY_MS = 86_400_000;
const GEAR: Gear = { unit: 'lb', bar: 45, smallest: 2.5 };

/**
 * Crafted saves for `?save=`, so store screenshots, e2e and a look at any screen don't need
 * weeks of lifting: `fresh` is a new user; `all` runs 5×5 with 30 workouts logged every other
 * day up to yesterday (a live streak of 30, a few missed reps); `late` is the same lifter 9
 * days after their last workout; `asleep` 20 days after; `lifting` has a workout in progress
 * with two sets marked.
 */
export function debugSave(id: DebugSaveId, now = Date.now()): SaveData {
  const s = createDefaultSave();
  if (id === 'fresh') return s;
  const away = id === 'late' ? 9 : id === 'asleep' ? 20 : 1;
  const p = FIVE_BY_FIVE;
  let states: Record<string, TrackState> = {
    squat: newTrackState(135),
    bench: newTrackState(95),
    row: newTrackState(95),
    ohp: newTrackState(65),
    deadlift: newTrackState(155),
  };
  const history: LogEntry[] = [];
  const count = 30;
  for (let i = 0; i < count; i++) {
    const at = now - (away + 2 * (count - 1 - i)) * DAY_MS;
    let w = startWorkout(p, i % 2, states, GEAR, at - 3_600_000);
    w = {
      ...w,
      lifts: w.lifts.map((l, li) => ({
        ...l,
        // Every seventh workout the first lift's last set comes up one short.
        sets: l.sets.map((set, si) => ({
          ...set,
          done: i % 7 === 5 && li === 0 && si === l.sets.length - 1 ? set.reps - 1 : set.reps,
        })),
      })),
    };
    const r = finishWorkout(p, states, w, GEAR, at, dayNumber(new Date(at)));
    states = r.states;
    history.push(r.entry);
  }
  s.progress = {
    ...s.progress,
    program: p.id,
    nextDay: count % p.days.length,
    tracks: states,
    history,
    cheered: 30,
  };
  s.stats.workouts = count;
  if (id === 'lifting') {
    const w = startWorkout(p, s.progress.nextDay, states, GEAR, now - 600_000);
    const first = w.lifts[0];
    if (first) first.sets = first.sets.map((set, i) => (i < 2 ? { ...set, done: set.reps } : set));
    s.progress.workout = { ...w, restFrom: now - 40_000, restFor: 90 };
  }
  return s;
}
