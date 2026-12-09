// What the home screen shows, worked out from the save once (on enter and when it changes)
// rather than every frame: the next workout or the one in progress, the streak, and Brick's mood.
import { homeMood, type HomeLine } from '../coach';
import {
  liftName,
  setsDone,
  startWorkout,
  summarize,
  type Attendance,
  type Gear,
  type Program,
  type TrackState,
  type Unit,
  type WorkSet,
  type Workout,
} from '../lift';

/** Lift lines that still fit above START at 400 px; more collapse into "+{n} MORE". */
export const HOME_MAX_LINES = 6;
/** How many lifts stay listed when the rest collapse. */
export const HOME_KEEP_LINES = 5;

export interface HomeLiftLine {
  name: string;
  summary: string;
  /** The "+{n} MORE" row standing in for the lifts that didn't fit. */
  more?: boolean;
}

export interface HomeModel {
  hasProgram: boolean;
  /** A workout of the current program is in progress (RESUME / DISCARD). */
  inProgress: boolean;
  /** The day shown: the workout in progress, or the program's next day. */
  day: number;
  dayName: string;
  /** Days in the program (0 with none). */
  days: number;
  /** One per lift, already collapsed to at most HOME_MAX_LINES rows. */
  lines: HomeLiftLine[];
  /** "3/15 SETS" with a workout in progress, otherwise ''. */
  progress: string;
  start: 'START' | 'RESUME' | 'PICK A PROGRAM';
  streak: number;
  /** The streak a miss ended, shown as "LAST STREAK {lost}" while the streak is 0. */
  lost: number;
  workouts: number;
  mood: HomeLine;
}

export interface HomeInput {
  program: Program | null;
  nextDay: number;
  states: Readonly<Record<string, TrackState>>;
  gear: Gear;
  workout: Workout | null;
  attendance: Attendance;
  /** Workouts ever logged (`stats.workouts`). */
  workouts: number;
  now: number;
}

/**
 * A lift's line on the panel: `summarize` ("BW" for a weight of 0), with the unit after a
 * number so "5×5 55" can't be read as reps.
 */
export function liftSummary(sets: readonly WorkSet[], unit?: Unit): string {
  const s = summarize(sets);
  return unit && /\d$/.test(s) ? `${s} ${unit.toUpperCase()}` : s;
}

/** Lines past the fifth fold into "+{n} MORE" once there are more than HOME_MAX_LINES. */
export function collapseLines(lines: readonly HomeLiftLine[]): HomeLiftLine[] {
  if (lines.length <= HOME_MAX_LINES) return [...lines];
  return [
    ...lines.slice(0, HOME_KEEP_LINES),
    { name: `+${lines.length - HOME_KEEP_LINES} MORE`, summary: '', more: true },
  ];
}

export function homeModel(i: HomeInput): HomeModel {
  const a = i.attendance;
  const base = {
    streak: a.streak,
    lost: a.streak === 0 ? a.lost : 0,
    workouts: i.workouts,
    mood: homeMood(a),
  };
  const p = i.program;
  if (!p) {
    return {
      ...base,
      hasProgram: false,
      inProgress: false,
      day: 0,
      dayName: '',
      days: 0,
      lines: [],
      progress: '',
      start: 'PICK A PROGRAM',
    };
  }
  // Same test as `openWorkout`: a workout left over from another program is not resumed.
  const live = i.workout && i.workout.program === p.id ? i.workout : null;
  const w = live ?? startWorkout(p, i.nextDay, i.states, i.gear, i.now);
  const done = live ? setsDone(live) : null;
  return {
    ...base,
    hasProgram: true,
    inProgress: !!live,
    day: w.day,
    dayName: w.dayName,
    days: p.days.length,
    lines: collapseLines(
      w.lifts.map((l) => ({ name: liftName(l.lift), summary: liftSummary(l.sets, i.gear.unit) })),
    ),
    progress: done ? `${done.done}/${done.total} SETS` : '',
    start: live ? 'RESUME' : 'START',
  };
}
