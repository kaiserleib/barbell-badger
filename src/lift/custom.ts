// Custom routines: the user's own days and lifts, edited on the phone and saved as plain
// data. Every slot of a lift shares one track, so a squat in two days is one squat weight.
import { liftById } from './library';
import type { Day, Program, Rule, Scheme, Slot, Track } from './types';

export interface CustomSlot {
  lift: string;
  sets: number;
  /** Reps, or the bottom of the range. */
  min: number;
  /** Top of the range; equal to `min` for fixed reps. */
  max: number;
  /** Increment in pounds (kilograms use half). */
  inc: number;
}

export interface CustomDay {
  name: string;
  slots: CustomSlot[];
}

export interface CustomProgram {
  perWeek: number;
  days: CustomDay[];
}

export const MAX_DAYS = 7;
export const MAX_SLOTS = 8;
export const DAY_NAMES = ['DAY A', 'DAY B', 'DAY C', 'DAY D', 'DAY E', 'DAY F', 'DAY G'];

export function defaultInc(lift: string): number {
  const l = liftById(lift);
  if (l.equipment === 'barbell') return lift === 'deadlift' || lift === 'sumo' ? 10 : 5;
  if (l.equipment === 'machine') return 10;
  return 5;
}

export function newSlot(lift: string): CustomSlot {
  const l = liftById(lift);
  if (l.equipment === 'barbell') return { lift, sets: 3, min: 5, max: 5, inc: defaultInc(lift) };
  return { lift, sets: 3, min: 8, max: 12, inc: defaultInc(lift) };
}

export function defaultCustom(): CustomProgram {
  return {
    perWeek: 3,
    days: [
      {
        name: 'DAY A',
        slots: [newSlot('squat'), newSlot('bench'), { ...newSlot('db_row'), min: 8, max: 12 }],
      },
      {
        name: 'DAY B',
        slots: [
          newSlot('squat'),
          newSlot('ohp'),
          { ...newSlot('deadlift'), sets: 1 },
          newSlot('chinup'),
        ],
      },
    ],
  };
}

const LINEAR: Rule = { kind: 'linear', failLimit: 3, deload: 0.1 };

function startFor(lift: string): number {
  const l = liftById(lift);
  if (l.equipment === 'barbell') return 45;
  if (l.equipment === 'bodyweight') return 0;
  if (l.equipment === 'dumbbell') return 20;
  return 50;
}

/** The engine's program for a custom routine. */
export function customToProgram(c: CustomProgram): Program {
  const tracks = new Map<string, Track>();
  const days: Day[] = c.days.map((d) => ({
    name: d.name,
    slots: d.slots.map((s): Slot => {
      if (!tracks.has(s.lift)) {
        tracks.set(s.lift, {
          id: s.lift,
          lift: s.lift,
          inc: s.inc,
          start: startFor(s.lift),
          basis: 'work',
        });
      }
      const scheme: Scheme =
        s.max > s.min
          ? { kind: 'range', sets: s.sets, min: s.min, max: s.max }
          : { kind: 'straight', sets: s.sets, reps: s.min };
      const rule: Rule = s.max > s.min ? { kind: 'double' } : LINEAR;
      return { track: s.lift, lift: s.lift, scheme, rule };
    }),
  }));
  return {
    id: 'custom',
    name: 'CUSTOM',
    blurb: 'YOUR OWN DAYS, LIFTS, SETS\nAND REP RANGES.',
    perWeek: c.perWeek,
    tracks: [...tracks.values()],
    days,
  };
}

function int(v: unknown, lo: number, hi: number, d: number): number {
  return typeof v === 'number' && Number.isFinite(v)
    ? Math.min(hi, Math.max(lo, Math.round(v)))
    : d;
}

/** Repairs a stored custom routine field by field. */
export function normalizeCustom(raw: unknown): CustomProgram {
  const d = defaultCustom();
  if (typeof raw !== 'object' || raw === null) return d;
  const r = raw as Record<string, unknown>;
  const days = Array.isArray(r.days) ? r.days.slice(0, MAX_DAYS) : [];
  const out: CustomDay[] = [];
  for (const [i, dayRaw] of days.entries()) {
    if (typeof dayRaw !== 'object' || dayRaw === null) continue;
    const dr = dayRaw as Record<string, unknown>;
    const slots: CustomSlot[] = [];
    for (const sr of Array.isArray(dr.slots) ? dr.slots.slice(0, MAX_SLOTS) : []) {
      if (typeof sr !== 'object' || sr === null) continue;
      const s = sr as Record<string, unknown>;
      if (typeof s.lift !== 'string' || s.lift === '') continue;
      const min = int(s.min, 1, 50, 5);
      slots.push({
        lift: s.lift,
        sets: int(s.sets, 1, 10, 3),
        min,
        max: Math.max(min, int(s.max, 1, 50, min)),
        inc: typeof s.inc === 'number' && s.inc >= 0 && s.inc <= 50 ? s.inc : defaultInc(s.lift),
      });
    }
    out.push({
      name: typeof dr.name === 'string' ? dr.name.slice(0, 14) : (DAY_NAMES[i] ?? 'DAY'),
      slots,
    });
  }
  if (out.length === 0) return d;
  return { perWeek: int(r.perWeek, 1, 7, 3), days: out };
}
