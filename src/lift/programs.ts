// The built-in programs, as data. The names describe the programs rather than borrow a
// brand. Percentages and rules: docs/design.md → "Programs".
import type { PctSet, Program, Rule, Slot, Track } from './types';

const LINEAR: Rule = { kind: 'linear', failLimit: 3, deload: 0.1 };
const ADVANCE: Rule = { kind: 'advance', failLimit: 2, deload: 0.1 };
const CYCLE: Rule = { kind: 'cycle', deload: 0.1 };
const NONE: Rule = { kind: 'none' };

function track(lift: string, inc: number, start: number, basis: Track['basis']): Track {
  return { id: lift, lift, inc, start, basis };
}

function straight(lift: string, sets: number, reps: number): Slot {
  return { track: lift, lift, scheme: { kind: 'straight', sets, reps }, rule: LINEAR };
}

const p = (pct: number, reps: number, amrap = false): PctSet =>
  amrap ? { pct, reps, amrap } : { pct, reps };

export const FIVE_BY_FIVE: Program = {
  id: '5x5',
  name: '5×5 LINEAR',
  blurb: 'THREE DAYS A WEEK. GO UP A STEP\nEVERY TIME YOU GET ALL 25.',
  perWeek: 3,
  tracks: [
    track('squat', 5, 45, 'work'),
    track('bench', 5, 45, 'work'),
    track('row', 5, 65, 'work'),
    track('ohp', 5, 45, 'work'),
    track('deadlift', 10, 95, 'work'),
  ],
  days: [
    {
      name: 'WORKOUT A',
      slots: [straight('squat', 5, 5), straight('bench', 5, 5), straight('row', 5, 5)],
    },
    {
      name: 'WORKOUT B',
      slots: [straight('squat', 5, 5), straight('ohp', 5, 5), straight('deadlift', 1, 5)],
    },
  ],
};

const MONDAY: PctSet[] = [p(0.5, 5), p(0.625, 5), p(0.75, 5), p(0.875, 5), p(1, 5)];
const LIGHT_SQUAT: PctSet[] = [p(0.5, 5), p(0.625, 5), p(0.75, 5), p(0.75, 5)];
const WEDNESDAY: PctSet[] = [p(0.625, 5), p(0.75, 5), p(0.875, 5), p(1, 5)];
const FRIDAY: PctSet[] = [p(0.5, 5), p(0.625, 5), p(0.75, 5), p(0.875, 5), p(1.025, 3), p(0.75, 8)];

function ramp(lift: string, sets: PctSet[], rule: Rule): Slot {
  return { track: lift, lift, scheme: { kind: 'ramp', sets }, rule };
}

export const MADCOW: Program = {
  id: 'madcow',
  name: 'ANGRY BOVINE',
  blurb: 'RAMPING SETS, HEAVY-LIGHT-MEDIUM.\nA NEW TOP SET EVERY WEEK.',
  perWeek: 3,
  tracks: [
    track('squat', 5, 135, 'top'),
    track('bench', 5, 115, 'top'),
    track('row', 5, 115, 'top'),
    track('ohp', 5, 75, 'top'),
    track('deadlift', 5, 185, 'top'),
  ],
  days: [
    {
      name: 'HEAVY DAY',
      slots: [ramp('squat', MONDAY, NONE), ramp('bench', MONDAY, NONE), ramp('row', MONDAY, NONE)],
    },
    {
      name: 'LIGHT DAY',
      slots: [
        ramp('squat', LIGHT_SQUAT, NONE),
        ramp('ohp', WEDNESDAY, ADVANCE),
        ramp('deadlift', WEDNESDAY, ADVANCE),
      ],
    },
    {
      name: 'MEDIUM DAY',
      slots: [
        ramp('squat', FRIDAY, ADVANCE),
        ramp('bench', FRIDAY, ADVANCE),
        ramp('row', FRIDAY, ADVANCE),
      ],
    },
  ],
};

/** Weeks 1 to 4 of a 4-week wave, as shares of the training max. */
export const WAVE: PctSet[][] = [
  [p(0.65, 5), p(0.75, 5), p(0.85, 5, true)],
  [p(0.7, 3), p(0.8, 3), p(0.9, 3, true)],
  [p(0.75, 5), p(0.85, 3), p(0.95, 1, true)],
  [p(0.4, 5), p(0.5, 5), p(0.6, 5)],
];

function wave(lift: string): Slot {
  return { track: lift, lift, scheme: { kind: 'wave', weeks: WAVE }, rule: CYCLE };
}

function bbb(lift: string): Slot {
  return {
    track: lift,
    lift,
    scheme: { kind: 'percent', sets: 5, reps: 10, pct: 0.5 },
    rule: NONE,
  };
}

const TM_TRACKS: Track[] = [
  track('ohp', 5, 85, 'tm'),
  track('deadlift', 10, 225, 'tm'),
  track('bench', 5, 135, 'tm'),
  track('squat', 10, 185, 'tm'),
];

export const FIVE_THREE_ONE: Program = {
  id: '531',
  name: '4-WEEK WAVE',
  blurb: 'FOUR DAYS, FOUR-WEEK WAVES OFF A\nTRAINING MAX. LAST SET: ALL YOU GOT.',
  perWeek: 4,
  tracks: TM_TRACKS,
  days: [
    { name: 'PRESS DAY', slots: [wave('ohp')] },
    { name: 'DEADLIFT DAY', slots: [wave('deadlift')] },
    { name: 'BENCH DAY', slots: [wave('bench')] },
    { name: 'SQUAT DAY', slots: [wave('squat')] },
  ],
};

export const FIVE_THREE_ONE_BBB: Program = {
  id: '531bbb',
  name: '4-WEEK WAVE + 5×10',
  blurb: 'THE SAME WAVES, THEN FIVE SETS\nOF TEN AT HALF THE TRAINING MAX.',
  perWeek: 4,
  tracks: TM_TRACKS,
  days: [
    { name: 'PRESS DAY', slots: [wave('ohp'), bbb('ohp')] },
    { name: 'DEADLIFT DAY', slots: [wave('deadlift'), bbb('deadlift')] },
    { name: 'BENCH DAY', slots: [wave('bench'), bbb('bench')] },
    { name: 'SQUAT DAY', slots: [wave('squat'), bbb('squat')] },
  ],
};

export const BUILT_IN: readonly Program[] = [
  FIVE_BY_FIVE,
  MADCOW,
  FIVE_THREE_ONE,
  FIVE_THREE_ONE_BBB,
];

export const CUSTOM_ID = 'custom';
