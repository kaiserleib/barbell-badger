// The data a program is made of. Programs are plain data (src/lift/programs.ts); the
// engine (src/lift/engine.ts) turns a slot and its track's state into today's sets, and a
// logged slot back into the track's next state. Weights are in the user's unit.

export type Unit = 'lb' | 'kg';

export type Equipment = 'barbell' | 'dumbbell' | 'bodyweight' | 'machine' | 'cable';

export interface Lift {
  id: string;
  /** Upper case, at most 16 characters: it heads a workout row. */
  name: string;
  equipment: Equipment;
  /** Lower-body lifts take the bigger increment in the 4-week wave's cycles. */
  lower?: boolean;
}

/** One set of a ramp or a wave, as a share of the track's weight. */
export interface PctSet {
  pct: number;
  reps: number;
  /** As many reps as possible; `reps` is the minimum. */
  amrap?: boolean;
}

export type Scheme =
  /** `sets` × `reps` at the track's weight (5×5, 1×5). */
  | { kind: 'straight'; sets: number; reps: number; amrap?: boolean }
  /** `sets` × `min`–`max` reps at the track's weight (3×8–12). */
  | { kind: 'range'; sets: number; min: number; max: number }
  /** Sets at shares of the track's weight, the same every time (Angry Bovine's ramps). */
  | { kind: 'ramp'; sets: PctSet[] }
  /** One list of sets per week, picked by how many times the track has been run (the 4-week wave). */
  | { kind: 'wave'; weeks: PctSet[][] }
  /** `sets` × `reps` at one share of the track's weight (the 4-week wave's 5×10 at 50%). */
  | { kind: 'percent'; sets: number; reps: number; pct: number };

export type Rule =
  /** Every set done: add the increment. `failLimit` misses running: cut by `deload`. */
  | { kind: 'linear'; failLimit: number; deload: number }
  /** Every set at the top of its range: add the increment. */
  | { kind: 'double' }
  /** Every set done: the track becomes the heaviest set's weight (at least one increment up). */
  | { kind: 'advance'; failLimit: number; deload: number }
  /** Counts the wave; after the last week, add the increment, or cut by `deload` if an AMRAP fell short. */
  | { kind: 'cycle'; deload: number }
  /** Leaves the track alone. */
  | { kind: 'none' };

export interface Slot {
  /** Which track's weight this slot reads and moves. */
  track: string;
  lift: string;
  scheme: Scheme;
  rule: Rule;
}

export interface Day {
  name: string;
  slots: Slot[];
}

/** What a track's number means, which decides how the starting weight is asked for. */
export type TrackBasis = 'work' | 'top' | 'tm';

export interface Track {
  id: string;
  lift: string;
  /** Increment in pounds; kilograms use half (5 lb ↔ 2.5 kg). */
  inc: number;
  basis: TrackBasis;
  /** Starting weight in pounds, before the user says otherwise. */
  start: number;
}

export interface Program {
  id: string;
  /** Upper case, at most 18 characters. */
  name: string;
  /** Two short upper-case lines for the program list. */
  blurb: string;
  /** Workouts a week, for the streak. */
  perWeek: number;
  tracks: Track[];
  /** Run in order, round and round. */
  days: Day[];
}

/** A track's running state, saved. */
export interface TrackState {
  weight: number;
  /** Misses running (linear and advance rules). */
  fails: number;
  /** Times its wave slot has been logged (cycle rule). */
  count: number;
  /** An AMRAP fell short this cycle. */
  short: boolean;
}

/** One set as prescribed and as done. `done` is -1 until the set is marked. */
export interface WorkSet {
  weight: number;
  reps: number;
  /** Top of a rep range. */
  max?: number;
  amrap?: boolean;
  done: number;
}

export interface WorkLift {
  slot: number;
  lift: string;
  track: string;
  sets: WorkSet[];
}

/** What a logged workout did to a track. */
export interface Change {
  track: string;
  lift: string;
  from: number;
  to: number;
  kind: 'up' | 'same' | 'down' | 'skip';
}
