// Scripted lifters that run a program through the real engine for simulated weeks, so the
// balance targets in docs/design.md → "Balance" can be tested and docs/balance.md generated
// (tools/balance.mjs). Pure and seeded: no Math.random(), no clock, no save.
import { startStates, type Gear } from './engine';
import { liftById } from './library';
import { attendance } from './streak';
import type { Change, Program, TrackState, WorkSet } from './types';
import { LB_PER_KG } from './units';
import { AMRAP_CAP, finishWorkout, startWorkout, type Workout } from './workout';

export const LB_GEAR: Gear = { unit: 'lb', bar: 45, smallest: 2.5 };
export const KG_GEAR: Gear = { unit: 'kg', bar: 20, smallest: 1.25 };

/** Monday, 5 January 2026, as a `dayNumber()`. Any Monday would do. */
export const MONDAY = 20458;

/** A tiny seeded generator, returning [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** What a lifter knows about the set in front of them. */
export interface SetContext {
  program: Program;
  gear: Gear;
  track: string;
  lift: string;
  /** Weeks since the run started, from 0. */
  week: number;
  /** Calendar day (`dayNumber()`). */
  day: number;
  /** Index of this set in the slot. */
  index: number;
  /** The slot's sets as prescribed. */
  sets: readonly WorkSet[];
}

export interface Lifter {
  name: string;
  /** Reps done on a prescribed set (0 or more). */
  decide(set: WorkSet, ctx: SetContext): number;
  /** False for a week the lifter stays home entirely. Every week when absent. */
  attends?(week: number): boolean;
}

function target(set: WorkSet): number {
  return set.max ?? set.reps;
}

/** Makes every rep; beats an AMRAP minimum by 3; takes a range to the top. */
export function perfectLifter(): Lifter {
  return {
    name: 'perfect',
    decide: (set) => (set.amrap ? set.reps + 3 : target(set)),
  };
}

/** The perfect lifter, who stays home every fourth week. */
export function skipperLifter(): Lifter {
  const p = perfectLifter();
  return { name: 'skipper', decide: p.decide, attends: (week) => week % 4 !== 3 };
}

export interface RealisticLifter extends Lifter {
  /** The true 5-rep max on a track in a given week, in pounds. */
  trueMax(track: string, week: number): number;
}

/** How much a true max grows each week. */
export const WEEKLY_GROWTH = 0.005;
/** How far a day's form swings the true max, either way. */
export const FORM_SWING = 0.03;

/**
 * A lifter with a true 5-rep max per track, starting at the program's start × 1.4 and
 * growing 0.5% a week. Reps follow Epley from that max (1RM = 5RM × 7/6, reps = 30 × (1RM / w − 1)),
 * on a day's form of ±3% drawn from its own rng, and stop at the target except on an AMRAP.
 */
export function realisticLifter(program: Program, seed = 1): RealisticLifter {
  const rng = mulberry32(seed);
  const base = new Map(program.tracks.map((t) => [t.id, t.start * 1.4]));
  let formDay = Number.NaN;
  let form = 1;
  const trueMax = (track: string, week: number): number =>
    (base.get(track) ?? 0) * Math.pow(1 + WEEKLY_GROWTH, week);
  return {
    name: 'realistic',
    trueMax,
    decide(set, ctx) {
      if (ctx.day !== formDay) {
        formDay = ctx.day;
        form = 1 + (rng() * 2 - 1) * FORM_SWING;
      }
      const lb = ctx.gear.unit === 'kg' ? set.weight * LB_PER_KG : set.weight;
      const max = trueMax(ctx.track, ctx.week);
      if (lb <= 0 || max <= 0) return target(set);
      const oneRm = max * (7 / 6) * form;
      const reps = Math.max(0, Math.floor(30 * (oneRm / lb - 1) + 1e-9));
      return set.amrap ? Math.min(reps, set.reps + AMRAP_CAP) : Math.min(reps, target(set));
    },
  };
}

/** Days of the week (0 = Monday) a program is trained on. */
export function schedule(perWeek: number): number[] {
  if (perWeek === 3) return [0, 2, 4];
  if (perWeek === 4) return [0, 1, 3, 4];
  const n = Math.max(1, Math.min(7, Math.round(perWeek)));
  return Array.from({ length: n }, (_, i) => Math.floor((i * 7) / n));
}

export interface Session {
  week: number;
  day: number;
  /** Index of the program day that was run. */
  dayIndex: number;
  dayName: string;
  before: Record<string, TrackState>;
  after: Record<string, TrackState>;
  /** The workout as done (every set marked). */
  workout: Workout;
  changes: Change[];
  /** The streak once this workout is logged. */
  streak: number;
}

export interface WeekRow {
  /** 1-based. */
  week: number;
  /** Track weights at the end of the week. */
  weights: Record<string, number>;
  /** Changes of kind `down` this week, per track. */
  deloads: Record<string, number>;
  /** Slots that move a track, done but not made this week, per track. */
  misses: Record<string, number>;
  /** The streak on the last day of the week. */
  streak: number;
  workouts: number;
}

export interface SimResult {
  program: string;
  lifter: string;
  gear: Gear;
  start: Record<string, TrackState>;
  states: Record<string, TrackState>;
  weeks: WeekRow[];
  sessions: Session[];
  longestStreak: number;
}

export interface SimOptions {
  gear?: Gear;
  /** Track states to start from; the program's starts in `gear` by default. */
  states?: Record<string, TrackState>;
  /** A Monday, as a `dayNumber()`. */
  startDay?: number;
}

function zeroes(program: Program): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of program.tracks) out[t.id] = 0;
  return out;
}

/**
 * Runs `weeks` of `program` for `lifter` as the app does: start the next day's workout,
 * mark every set, finish it, move to the next day, and track attendance.
 */
export function simulate(
  program: Program,
  lifter: Lifter,
  weeks: number,
  opts: SimOptions = {},
): SimResult {
  const gear = opts.gear ?? LB_GEAR;
  const startDay = opts.startDay ?? MONDAY;
  const start = opts.states ?? startStates(program, gear);
  let states: Record<string, TrackState> = { ...start };
  const days: number[] = [];
  const sessions: Session[] = [];
  const rows: WeekRow[] = [];
  const offsets = schedule(program.perWeek);
  let nextDay = 0;
  let longest = 0;
  for (let week = 0; week < weeks; week++) {
    const deloads = zeroes(program);
    const misses = zeroes(program);
    let workouts = 0;
    if (lifter.attends?.(week) !== false) {
      for (const off of offsets) {
        const day = startDay + week * 7 + off;
        const now = day * 86_400_000;
        const w = startWorkout(program, nextDay, states, gear, now);
        const slots = program.days[w.day]?.slots ?? [];
        const done: Workout = {
          ...w,
          lifts: w.lifts.map((l) => ({
            ...l,
            sets: l.sets.map((s, index) => ({
              ...s,
              done: lifter.decide(s, {
                program,
                gear,
                track: l.track,
                lift: l.lift,
                week,
                day,
                index,
                sets: l.sets,
              }),
            })),
          })),
        };
        for (const l of done.lifts) {
          const rule = slots[l.slot]?.rule.kind;
          if (rule && rule !== 'none' && l.sets.some((s) => s.done < s.reps))
            misses[l.track] = (misses[l.track] ?? 0) + 1;
        }
        const r = finishWorkout(program, states, done, gear, now, day);
        for (const c of r.entry.changes)
          if (c.kind === 'down') deloads[c.track] = (deloads[c.track] ?? 0) + 1;
        days.push(day);
        const streak = attendance(days, day, program.perWeek).streak;
        longest = Math.max(longest, streak);
        sessions.push({
          week,
          day,
          dayIndex: w.day,
          dayName: w.dayName,
          before: states,
          after: r.states,
          workout: done,
          changes: r.entry.changes,
          streak,
        });
        states = r.states;
        nextDay = (w.day + 1) % program.days.length;
        workouts++;
      }
    }
    const weights: Record<string, number> = {};
    for (const t of program.tracks) weights[t.id] = states[t.id]?.weight ?? 0;
    rows.push({
      week: week + 1,
      weights,
      deloads,
      misses,
      streak: attendance(days, startDay + week * 7 + 6, program.perWeek).streak,
      workouts,
    });
  }
  return {
    program: program.id,
    lifter: lifter.name,
    gear,
    start,
    states,
    weeks: rows,
    sessions,
    longestStreak: longest,
  };
}

/** The three lifters, fresh, for a program. */
export function lifters(program: Program, seed = 1): Lifter[] {
  return [perfectLifter(), realisticLifter(program, seed), skipperLifter()];
}

/** The weeks docs/balance.md reports. */
export const REPORT_WEEKS = [12, 26, 52] as const;

function fmt(w: number): string {
  return String(+w.toFixed(2));
}

/** The balance tables in docs/balance.md, as markdown: every program × lifter, in `gear`. */
export function balanceTables(programs: readonly Program[], gear: Gear = LB_GEAR): string {
  const out: string[] = [];
  for (const p of programs) {
    out.push(`### ${p.name} (\`${p.id}\`), ${gear.unit}`, '');
    out.push(
      `| Lifter | Lift | Start | Wk ${REPORT_WEEKS.join(' | Wk ')} | Deloads |`,
      `|---|---|---:|${REPORT_WEEKS.map(() => '---:').join('|')}|---:|`,
    );
    const summary: string[] = [];
    for (const lifter of lifters(p)) {
      const r = simulate(p, lifter, 52, { gear });
      for (const t of p.tracks) {
        const at = REPORT_WEEKS.map((wk) => fmt(r.weeks[wk - 1]?.weights[t.id] ?? 0));
        const deloads = r.weeks.reduce((n, row) => n + (row.deloads[t.id] ?? 0), 0);
        out.push(
          `| ${lifter.name} | ${liftById(t.lift).name} | ${fmt(r.start[t.id]?.weight ?? 0)} | ${at.join(' | ')} | ${deloads} |`,
        );
      }
      const misses = r.weeks.reduce(
        (n, row) => n + Object.values(row.misses).reduce((a, b) => a + b, 0),
        0,
      );
      summary.push(
        `- ${lifter.name}: ${r.sessions.length} workouts, ${misses} missed slots, longest streak ${r.longestStreak}.`,
      );
    }
    out.push('', ...summary, '');
  }
  return out.join('\n');
}
