// App-wide save API. Boot calls `loadSave()` once; everything else is synchronous.
// Until then (and in tests) the save lives in memory, so reads and writes never throw.
import { platform } from '../platform';
import { MemoryStorage } from '../platform/web/storage';
import { SaveStore } from './save';
import {
  attendance,
  BUILT_IN,
  convert,
  CUSTOM_ID,
  customToProgram,
  dayNumber,
  finishWorkout,
  liftById,
  newTrackState,
  roundWeight,
  startStates,
  startWorkout,
  stepFor,
  type Attendance,
  type CustomProgram,
  type Gear,
  type LogEntry,
  type Program,
  type TrackState,
  type Unit,
  type Workout,
} from '../lift';
import {
  createDefaultSave,
  HISTORY_MAX,
  normalize,
  normalizeSettings,
  type SaveData,
  type Settings,
} from './schema';

export * from './schema';
export { CORRUPT_BACKUP_KEY, SAVE_DEBOUNCE_MS, SAVE_KEY, SaveStore } from './save';
export type { SaveStoreOptions } from './save';

const listeners = new Set<(save: SaveData) => void>();
let store = attach(new SaveStore(new MemoryStorage()));
/** Set by `useMemorySave`: `loadSave` then leaves platform storage alone. */
let memoryMode = false;

function attach(next: SaveStore): SaveStore {
  next.onChange((save) => {
    for (const cb of listeners) cb(save);
  });
  return next;
}

function swap(next: SaveStore): void {
  store.dispose();
  store = attach(next);
}

/**
 * Reads the save from `platform.storage` and flushes pending writes on
 * `platform.lifecycle.onPause`. Call once at boot, after the platform is selected.
 * Changes made before this resolves are replaced by what was stored.
 */
export async function loadSave(): Promise<void> {
  if (memoryMode) {
    // Still "fires on load", so boot code behaves the same in both modes.
    for (const cb of listeners) cb(store.data);
    return;
  }
  const next = new SaveStore(platform.storage);
  swap(next);
  next.bindLifecycle(platform.lifecycle);
  await next.load();
}

/**
 * Switches to a throwaway in-memory save (tests, `?save=fresh`-style flags), starting from
 * `save` or defaults. Nothing touches platform storage afterwards, even if `loadSave` is called.
 * Listeners stay subscribed and are notified.
 */
export function useMemorySave(save?: SaveData): void {
  memoryMode = true;
  const initial = save ? normalize(save) : createDefaultSave();
  swap(new SaveStore(new MemoryStorage(), {}, initial));
  for (const cb of listeners) cb(initial);
}

/** Current save; defaults before `loadSave` resolves. Treat as immutable: every change makes a new object. */
export function getSave(): Readonly<SaveData> {
  return store.data;
}

export function getSettings(): Readonly<Settings> {
  return store.data.settings;
}

/** Merges `patch` into settings; out-of-range or malformed values are repaired. */
export function updateSettings(patch: Partial<Settings>): Readonly<Settings> {
  const s = store.data;
  store.set({ ...s, settings: normalizeSettings({ ...s.settings, ...patch }) });
  return store.data.settings;
}

/** Fires on load and on every change, and survives `loadSave` / `useMemorySave`. Returns an unsubscribe function. */
export function onSaveChange(fn: (save: Readonly<SaveData>) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Wipes progress, stats and settings back to defaults and stores that right away. */
export function resetSave(): Promise<void> {
  store.set(createDefaultSave());
  return store.saveNow();
}

/** Writes any pending change now. Resolves once stored. */
export function flushSave(): Promise<void> {
  return store.flush();
}

/** Test helper: back to the pre-boot state, with no listeners. */
export function resetSaveForTests(): void {
  listeners.clear();
  memoryMode = false;
  swap(new SaveStore(new MemoryStorage()));
}

// ---------------------------------------------------------------------------
// The training log: the program, its tracks, the workout in progress and the history.

export function gear(): Gear {
  const s = store.data.settings;
  return { unit: s.unit, bar: s.bar, smallest: s.smallest };
}

/** A program by id: a built-in one, or the user's custom routine. */
export function programById(id: string): Program | null {
  if (id === CUSTOM_ID) return customToProgram(store.data.progress.custom);
  return BUILT_IN.find((p) => p.id === id) ?? null;
}

export function currentProgram(): Program | null {
  return programById(store.data.progress.program);
}

function setProgress(patch: Partial<SaveData['progress']>): void {
  const s = store.data;
  store.set({ ...s, progress: { ...s.progress, ...patch } });
}

/** Track states for a program: the ones kept, with defaults filled in for any it adds. */
function statesFor(
  p: Program,
  keep: Readonly<Record<string, TrackState>>,
): Record<string, TrackState> {
  const out = startStates(p, gear());
  for (const t of p.tracks) {
    const k = keep[t.id];
    if (k) out[t.id] = k;
  }
  return out;
}

/** Switches to `id` with these starting weights (by track id); the history stays. */
export function chooseProgram(id: string, weights: Readonly<Record<string, number>>): void {
  const p = programById(id);
  if (!p) return;
  const tracks = startStates(p, gear());
  for (const [k, w] of Object.entries(weights)) tracks[k] = newTrackState(w);
  setProgress({ program: id, nextDay: 0, tracks, workout: null });
}

/** The custom routine changed: the weights of lifts it still uses are kept. */
export function updateCustom(c: CustomProgram): void {
  const prog = store.data.progress;
  if (prog.program !== CUSTOM_ID) {
    setProgress({ custom: c });
    return;
  }
  const p = customToProgram(c);
  setProgress({
    custom: c,
    tracks: statesFor(p, prog.tracks),
    nextDay: prog.nextDay % Math.max(1, p.days.length),
    workout: null,
  });
}

export function setNextDay(day: number): void {
  const p = currentProgram();
  if (!p) return;
  const n = p.days.length;
  setProgress({ nextDay: ((day % n) + n) % n });
}

export function trackStates(): Readonly<Record<string, TrackState>> {
  const p = currentProgram();
  return p ? statesFor(p, store.data.progress.tracks) : store.data.progress.tracks;
}

/** Rounds and stores a track's weight. */
export function setTrackWeight(track: string, weight: number): TrackState | null {
  const p = currentProgram();
  const t = p?.tracks.find((x) => x.id === track);
  if (!p || !t) return null;
  const g = gear();
  const w = roundWeight(weight, liftById(t.lift).equipment, stepFor(g.smallest), g.bar);
  const states = trackStates();
  const next: TrackState = { ...(states[track] ?? newTrackState(w)), weight: w };
  setProgress({ tracks: { ...states, [track]: next } });
  return next;
}

/** The workout in progress, or a new one on the next day. */
export function openWorkout(now = Date.now()): Workout | null {
  const prog = store.data.progress;
  const p = currentProgram();
  if (!p) return null;
  if (prog.workout && prog.workout.program === p.id) return prog.workout;
  const w = startWorkout(p, prog.nextDay, trackStates(), gear(), now);
  setProgress({ workout: w });
  return w;
}

export function saveWorkout(w: Workout | null): void {
  setProgress({ workout: w });
}

export interface Finished {
  entry: LogEntry;
  before: Attendance;
  after: Attendance;
  /** A milestone Brick hasn't cheered yet, or 0. */
  milestone: number;
  /** When the workout was started (ms). */
  started: number;
}

export function attendanceNow(today = dayNumber()): Attendance {
  const p = currentProgram();
  return attendance(
    store.data.progress.history.map((e) => e.day),
    today,
    p?.perWeek ?? 3,
  );
}

/** Logs the workout in progress and moves the program on. */
export function completeWorkout(
  isMilestone: (n: number) => boolean,
  now = Date.now(),
): Finished | null {
  const s = store.data;
  const p = currentProgram();
  const w = s.progress.workout;
  if (!p || !w) return null;
  const today = dayNumber(new Date(now));
  const before = attendanceNow(today);
  const r = finishWorkout(p, trackStates(), w, gear(), now, today);
  const history = [...s.progress.history, r.entry].slice(-HISTORY_MAX);
  const after = attendance(
    history.map((e) => e.day),
    today,
    p.perWeek,
  );
  const milestone =
    isMilestone(after.streak) && after.streak > s.progress.cheered ? after.streak : 0;
  store.set({
    ...s,
    progress: {
      ...s.progress,
      tracks: r.states,
      nextDay: (w.day + 1) % p.days.length,
      workout: null,
      history,
      cheered: milestone > 0 ? milestone : after.streak === 0 ? 0 : s.progress.cheered,
    },
    stats: { workouts: s.stats.workouts + 1 },
  });
  return { entry: r.entry, before, after, milestone, started: w.started };
}

/** Removes one workout from the history (it does not undo its weight changes). */
export function deleteEntry(at: number): void {
  setProgress({ history: store.data.progress.history.filter((e) => e.at !== at) });
}

/** Switches units, converting and re-rounding every weight the program and workout hold. */
export function setUnit(unit: Unit): void {
  const s = store.data;
  const from = s.settings.unit;
  if (from === unit) return;
  const settings = normalizeSettings({
    ...s.settings,
    unit,
    bar: unit === 'kg' ? 20 : 45,
    smallest: unit === 'kg' ? 1.25 : 2.5,
  });
  const step = stepFor(settings.smallest);
  const conv = (w: number, lift: string): number =>
    roundWeight(convert(w, from, unit), liftById(lift).equipment, step, settings.bar);
  const p = programById(s.progress.program);
  const tracks: Record<string, TrackState> = {};
  for (const [k, t] of Object.entries(s.progress.tracks)) {
    const lift = p?.tracks.find((x) => x.id === k)?.lift ?? k;
    tracks[k] = { ...t, weight: conv(t.weight, lift) };
  }
  const workout = s.progress.workout
    ? {
        ...s.progress.workout,
        lifts: s.progress.workout.lifts.map((l) => ({
          ...l,
          sets: l.sets.map((x) => ({ ...x, weight: conv(x.weight, l.lift) })),
        })),
      }
    : null;
  store.set({ ...s, settings, progress: { ...s.progress, tracks, workout } });
}
