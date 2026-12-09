// Persistent save format. Pure data + validation; no I/O.
import {
  DEFAULT_BAR,
  DEFAULT_SMALLEST,
  normalizeCustom,
  type CustomProgram,
  type LogEntry,
  type LoggedSet,
  type TrackState,
  type Unit,
  type WorkLift,
  type Workout,
  type WorkSet,
} from '../lift';
import { defaultCustom } from '../lift/custom';

export const SAVE_VERSION = 1;
/** Oldest workouts are dropped past this many (years of three a week). */
export const HISTORY_MAX = 2000;

export const STICK_RADIUS_SCALE_MIN = 0.5;
export const STICK_RADIUS_SCALE_MAX = 2;

export interface Settings {
  /** Volume 0..1. */
  musicVolume: number;
  /** Volume 0..1. */
  sfxVolume: number;
  haptics: boolean;
  /** Virtual stick alpha 0..1. */
  stickOpacity: number;
  /** Multiplier on the stick's base radius. */
  stickRadiusScale: number;
  unit: Unit;
  /** Empty bar, in `unit`. */
  bar: number;
  /** Smallest plate the user has, in `unit`; weights round to a pair of it. */
  smallest: number;
  /** Rest clock targets in seconds: after a made set, a hard one, a missed one. */
  restEasy: number;
  restHard: number;
  restFail: number;
}

/** The program being run and where it stands. Plain data, every field normalized. */
export interface Progress {
  /** A built-in program id, 'custom', or '' before one is picked. */
  program: string;
  /** Index of the next workout day. */
  nextDay: number;
  /** Track states by track id, for the current program. */
  tracks: Record<string, TrackState>;
  custom: CustomProgram;
  /** A workout in progress, kept so leaving the app doesn't lose it. */
  workout: Workout | null;
  /** Finished workouts, oldest first. */
  history: LogEntry[];
  /** The last streak milestone Brick celebrated, so he does it once. */
  cheered: number;
}

export interface SaveStats {
  workouts: number;
}

export interface SaveData {
  version: number;
  settings: Settings;
  progress: Progress;
  stats: SaveStats;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  // A gym already has music: the theme is off until it's turned up in settings.
  musicVolume: 0,
  sfxVolume: 0.8,
  haptics: true,
  stickOpacity: 0.5,
  stickRadiusScale: 1,
  unit: 'lb',
  bar: DEFAULT_BAR.lb,
  smallest: DEFAULT_SMALLEST.lb,
  restEasy: 90,
  restHard: 180,
  restFail: 300,
});

export function createDefaultProgress(): Progress {
  return {
    program: '',
    nextDay: 0,
    tracks: {},
    custom: defaultCustom(),
    workout: null,
    history: [],
    cheered: 0,
  };
}

export function createDefaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    progress: createDefaultProgress(),
    stats: { workouts: 0 },
  };
}

export class SaveFormatError extends Error {}

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function count(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
}

function clamped(v: unknown, fallback: number, min: number, max: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

export function normalizeSettings(v: unknown): Settings {
  const s = isObj(v) ? v : {};
  const d = DEFAULT_SETTINGS;
  return {
    musicVolume: clamped(s.musicVolume, d.musicVolume, 0, 1),
    sfxVolume: clamped(s.sfxVolume, d.sfxVolume, 0, 1),
    haptics: typeof s.haptics === 'boolean' ? s.haptics : d.haptics,
    stickOpacity: clamped(s.stickOpacity, d.stickOpacity, 0, 1),
    stickRadiusScale: clamped(
      s.stickRadiusScale,
      d.stickRadiusScale,
      STICK_RADIUS_SCALE_MIN,
      STICK_RADIUS_SCALE_MAX,
    ),
    unit: s.unit === 'kg' ? 'kg' : 'lb',
    bar: clamped(s.bar, s.unit === 'kg' ? DEFAULT_BAR.kg : d.bar, 0, 100),
    smallest: [0.25, 0.5, 1, 1.25, 2.5, 5].includes(s.smallest as number)
      ? (s.smallest as number)
      : s.unit === 'kg'
        ? DEFAULT_SMALLEST.kg
        : d.smallest,
    restEasy: Math.round(clamped(s.restEasy, d.restEasy, 15, 900)),
    restHard: Math.round(clamped(s.restHard, d.restHard, 15, 900)),
    restFail: Math.round(clamped(s.restFail, d.restFail, 15, 900)),
  };
}

function num(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

function normalizeTrack(v: unknown): TrackState | null {
  if (!isObj(v)) return null;
  return {
    weight: Math.max(0, num(v.weight)),
    fails: count(v.fails, 0),
    count: count(v.count, 0),
    short: v.short === true,
  };
}

function normalizeSet(v: unknown): WorkSet | null {
  if (!isObj(v)) return null;
  const s: WorkSet = {
    weight: Math.max(0, num(v.weight)),
    reps: count(v.reps, 0),
    done: Math.max(-1, Math.floor(num(v.done, -1))),
  };
  if (typeof v.max === 'number' && Number.isFinite(v.max)) s.max = count(v.max, s.reps);
  if (v.amrap === true) s.amrap = true;
  return s;
}

function sets(v: unknown): WorkSet[] {
  return Array.isArray(v) ? v.map(normalizeSet).filter((s): s is WorkSet => s !== null) : [];
}

function normalizeWorkout(v: unknown): Workout | null {
  if (!isObj(v) || !Array.isArray(v.lifts)) return null;
  const lifts: WorkLift[] = [];
  for (const l of v.lifts) {
    if (!isObj(l) || typeof l.lift !== 'string') continue;
    lifts.push({
      slot: count(l.slot, 0),
      lift: l.lift,
      track: str(l.track, l.lift),
      sets: sets(l.sets),
    });
  }
  return {
    program: str(v.program),
    day: count(v.day, 0),
    dayName: str(v.dayName),
    started: num(v.started),
    lifts,
    restFrom: num(v.restFrom),
    restFor: count(v.restFor, 0),
  };
}

function normalizeEntry(v: unknown): LogEntry | null {
  if (!isObj(v) || !Array.isArray(v.lifts)) return null;
  return {
    at: num(v.at),
    day: Math.floor(num(v.day)),
    program: str(v.program),
    dayName: str(v.dayName),
    unit: v.unit === 'kg' ? 'kg' : 'lb',
    lifts: v.lifts
      .filter((l): l is Obj => isObj(l) && typeof l.lift === 'string')
      .map((l) => ({ lift: l.lift as string, sets: sets(l.sets) as LoggedSet[] })),
    changes: Array.isArray(v.changes)
      ? v.changes
          .filter((c): c is Obj => isObj(c) && typeof c.lift === 'string')
          .map((c) => ({
            track: str(c.track, c.lift as string),
            lift: c.lift as string,
            from: num(c.from),
            to: num(c.to),
            kind: (['up', 'same', 'down', 'skip'] as const).find((k) => k === c.kind) ?? 'same',
          }))
      : [],
  };
}

export function normalizeProgress(v: unknown): Progress {
  const p = isObj(v) ? v : {};
  const tracks: Record<string, TrackState> = {};
  if (isObj(p.tracks)) {
    for (const [k, t] of Object.entries(p.tracks)) {
      const n = normalizeTrack(t);
      if (n) tracks[k] = n;
    }
  }
  const history = Array.isArray(p.history)
    ? p.history.map(normalizeEntry).filter((e): e is LogEntry => e !== null)
    : [];
  history.sort((a, b) => a.at - b.at);
  return {
    program: str(p.program),
    nextDay: count(p.nextDay, 0),
    tracks,
    custom: normalizeCustom(p.custom),
    workout: normalizeWorkout(p.workout),
    history: history.slice(-HISTORY_MAX),
    cheered: count(p.cheered, 0),
  };
}

/** Coerces any object into a valid SaveData: bad fields defaulted, unknown fields dropped. */
export function normalize(raw: unknown): SaveData {
  const r = isObj(raw) ? raw : {};
  const progress = isObj(r.progress) ? r.progress : {};
  const stats = isObj(r.stats) ? r.stats : {};
  return {
    version: SAVE_VERSION,
    settings: normalizeSettings(r.settings),
    progress: normalizeProgress(progress),
    stats: { workouts: count(stats.workouts, 0) },
  };
}

/**
 * Parses a stored blob. Throws SaveFormatError on invalid JSON or a non-object;
 * the caller treats that as corruption. Anything else is repaired field by field.
 */
export function parseSave(json: string): SaveData {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch (e) {
    throw new SaveFormatError(`Invalid JSON: ${(e as Error).message}`);
  }
  if (!isObj(raw)) throw new SaveFormatError('Not a save object');
  if (typeof raw.version === 'number' && raw.version > SAVE_VERSION) {
    // A newer build wrote this; keep what we understand rather than wiping progress.
    console.warn(`Save version ${raw.version} read by a v${SAVE_VERSION} build`);
  }
  return normalize(raw);
}

export function serializeSave(save: SaveData): string {
  return JSON.stringify(save);
}
