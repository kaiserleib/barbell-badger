// The workout screen's model, kept pure so it can be tested without a canvas: where each
// lift's block and circles sit, what a tap does to the workout, the scheme line, the rest
// clock's once-only cues, and how often Brick may speak.
import type { Scheme, Workout, WorkSet } from '../lift';
import { restFor, setMade, setsDone, tapSet, withDone } from '../lift';
import { HEADER_H } from './common';

/** The list scrolls between the header and the footer. */
export const LIST_TOP = HEADER_H;
export const FOOTER_H = 76;
/** Space above the first block. */
export const LIST_PAD = 6;

export const CIRCLE_X = 8;
export const CIRCLE_GAP = 4;
const CIRCLE_SPAN = 224;
const CIRCLE_MAX = 30;

const LINE1_H = 12;
const LINE2_H = 9;
const WEIGHTS_H = 10;
const BLOCK_GAP = 10;

/** The weight button on a block's first line. */
export const WEIGHT_BTN = { x: 156, dy: -2, w: 76, h: 18 } as const;

/** Seconds between two new lines from Brick. */
export const CHATTER_GAP = 1.5;
/** Seconds past the rest target before Brick nudges. */
export const REST_LONG = 120;

export function footerTop(h: number): number {
  return h - FOOTER_H;
}

export function listViewH(h: number): number {
  return footerTop(h) - LIST_TOP;
}

export function circleDiameter(n: number): number {
  const k = Math.max(1, n);
  return Math.min(CIRCLE_MAX, Math.floor((CIRCLE_SPAN - CIRCLE_GAP * (k - 1)) / k));
}

export function circleX(j: number, d: number): number {
  return CIRCLE_X + j * (d + CIRCLE_GAP);
}

/** Sets of differing weights show each weight under its circle. */
export function weightsDiffer(sets: readonly { weight: number }[]): boolean {
  const w = sets[0]?.weight;
  return sets.some((s) => s.weight !== w);
}

export interface BlockLayout {
  /** Content-space top of the block. */
  top: number;
  height: number;
  /** Circle diameter. */
  d: number;
  showWeights: boolean;
  /** Content-space top of the circles. */
  circlesY: number;
}

export interface WorkoutLayout {
  blocks: BlockLayout[];
  contentH: number;
}

export function blockHeight(d: number, showWeights: boolean): number {
  return LINE1_H + LINE2_H + d + (showWeights ? WEIGHTS_H : 0) + BLOCK_GAP;
}

export function layoutWorkout(w: Pick<Workout, 'lifts'>): WorkoutLayout {
  const blocks: BlockLayout[] = [];
  let y = LIST_PAD;
  for (const l of w.lifts) {
    const d = circleDiameter(l.sets.length);
    const showWeights = weightsDiffer(l.sets);
    const height = blockHeight(d, showWeights);
    blocks.push({ top: y, height, d, showWeights, circlesY: y + LINE1_H + LINE2_H });
    y += height;
  }
  return { blocks, contentH: y };
}

/** A tappable thing in the list, in content coordinates. */
export interface ListRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** The rows to keep on screen when it has keyboard focus. */
  revealTop: number;
  revealBottom: number;
}

/** The weight buttons and circles, in reading order (weight button first, then its circles). */
export function listRects(w: Pick<Workout, 'lifts'>, layout: WorkoutLayout): ListRect[] {
  const out: ListRect[] = [];
  w.lifts.forEach((l, i) => {
    const b = layout.blocks[i];
    if (!b) return;
    out.push({
      id: `w${i}`,
      x: WEIGHT_BTN.x,
      y: b.top + WEIGHT_BTN.dy,
      w: WEIGHT_BTN.w,
      h: WEIGHT_BTN.h,
      revealTop: b.top + WEIGHT_BTN.dy,
      revealBottom: b.top + LINE1_H + LINE2_H,
    });
    l.sets.forEach((_s, j) => {
      out.push({
        id: `s${i}_${j}`,
        x: circleX(j, b.d),
        y: b.circlesY,
        w: b.d,
        h: b.d,
        revealTop: b.top + WEIGHT_BTN.dy,
        revealBottom: b.circlesY + b.d + (b.showWeights ? WEIGHTS_H : 0),
      });
    });
  });
  return out;
}

/** `s{i}_{j}` → [i, j]; `w{i}` → [i, -1]; anything else → null. */
export function parseItem(id: string): [number, number] | null {
  const m = /^(?:s(\d+)_(\d+)|w(\d+))$/.exec(id);
  if (!m) return null;
  if (m[3] !== undefined) return [Number(m[3]), -1];
  return [Number(m[1]), Number(m[2])];
}

export type Zone = 'header' | 'list' | 'footer';

export function zoneAt(y: number, h: number): Zone {
  if (y < LIST_TOP) return 'header';
  return y < footerTop(h) ? 'list' : 'footer';
}

/** A list item can be tapped while its centre is inside the list, not under the header or footer. */
export function isTappable(contentY: number, itemH: number, scroll: number, h: number): boolean {
  const cy = LIST_TOP + contentY - scroll + itemH / 2;
  return cy >= LIST_TOP && cy < footerTop(h);
}

export function tappableIds(rects: readonly ListRect[], scroll: number, h: number): string[] {
  return rects.filter((r) => isTappable(r.y, r.h, scroll, h)).map((r) => r.id);
}

// ---------------------------------------------------------------------------
// The scheme line under a lift's name.

function waveLabel(sets: readonly { reps: number; amrap?: boolean }[]): string {
  if (!sets.some((s) => s.amrap)) return 'DELOAD';
  return sets.map((s) => `${s.reps}${s.amrap ? '+' : ''}`).join('/');
}

/** Runs of equal reps: [[4, 5], [1, 3], [1, 8]]. */
function repRuns(sets: readonly { reps: number }[]): [number, number][] {
  const runs: [number, number][] = [];
  for (const s of sets) {
    const last = runs[runs.length - 1];
    if (last && last[1] === s.reps) last[0]++;
    else runs.push([1, s.reps]);
  }
  return runs;
}

/**
 * "5×5", "3×5+", "3×8-12", "WEEK 3: 5/3/1+", "WEEK 4: DELOAD", "RAMP 5×5",
 * "RAMP 4×5, 1×3, 1×8", "5×10 AT 50%". `week` is 0-based (engine `waveWeek`).
 */
export function schemeLine(s: Scheme, week = 0): string {
  switch (s.kind) {
    case 'straight':
      return `${s.sets}×${s.reps}${s.amrap ? '+' : ''}`;
    case 'range':
      return `${s.sets}×${s.min}-${s.max}`;
    case 'wave': {
      const n = Math.max(1, s.weeks.length);
      const w = ((week % n) + n) % n;
      return `WEEK ${w + 1}: ${waveLabel(s.weeks[w] ?? [])}`;
    }
    case 'ramp':
      return `RAMP ${repRuns(s.sets)
        .map(([n, reps]) => `${n}×${reps}`)
        .join(', ')}`;
    case 'percent':
      // The fonts have no '@'.
      return `${s.sets}×${s.reps} AT ${Math.round(s.pct * 1000) / 10}%`;
  }
}

/** The text inside an empty circle: "5", "12" (top of a range), "5+". */
export function circleTarget(s: WorkSet): string {
  if (s.amrap) return `${s.reps}+`;
  return String(s.max ?? s.reps);
}

export type CircleState = 'empty' | 'made' | 'short';

export function circleState(s: WorkSet): CircleState {
  if (s.done < 0) return 'empty';
  return setMade(s) ? 'made' : 'short';
}

// ---------------------------------------------------------------------------
// Tapping a circle.

export interface TapOutcome {
  workout: Workout;
  /** The set's new state. */
  state: CircleState;
  sfx: 'set_done' | 'set_miss' | null;
  /** A set went from empty to made. */
  madeFromEmpty: boolean;
  /** A set went from made to short. */
  madeToShort: boolean;
  /** Became made from not made: the circle pops. */
  pop: boolean;
  /** An AMRAP set 2 or more over its target: the reps (the scene says it once per set). */
  amrapReps: number;
}

export function tapOutcome(
  w: Workout,
  lift: number,
  set: number,
  rest: { easy: number; hard: number; fail: number },
  now: number,
): TapOutcome | null {
  const before = w.lifts[lift]?.sets[set];
  if (!before) return null;
  const done = tapSet(before);
  const after: WorkSet = { ...before, done };
  let next = withDone(w, lift, set, done);
  const was = circleState(before);
  const state = circleState(after);
  if (done >= 0) next = { ...next, restFrom: now, restFor: restFor(after, rest) };
  else if (setsDone(next).done === 0) next = { ...next, restFrom: 0 };
  return {
    workout: next,
    state,
    sfx: state === 'made' ? 'set_done' : state === 'short' ? 'set_miss' : null,
    madeFromEmpty: was === 'empty' && state === 'made',
    madeToShort: was === 'made' && state === 'short',
    pop: was !== 'made' && state === 'made',
    amrapReps: after.amrap && done >= after.reps + 2 ? done : 0,
  };
}

// ---------------------------------------------------------------------------
// FINISH.

/** The question FINISH asks, or null when every set is marked. */
export function finishQuestion(w: Workout): readonly string[] | null {
  const { done, total } = setsDone(w);
  if (done === total) return null;
  if (done === 0) return ['NOTHING MARKED.', 'LOG IT AS SKIPPED?'];
  const n = total - done;
  return [`${n} ${n === 1 ? 'SET' : 'SETS'} NOT MARKED.`, 'THEY COUNT AS SKIPPED.'];
}

// ---------------------------------------------------------------------------
// The rest clock.

/** Seconds since the rest clock started, or -1 with no clock. */
export function restElapsed(w: Pick<Workout, 'restFrom'>, now: number): number {
  return w.restFrom > 0 ? Math.max(0, (now - w.restFrom) / 1000) : -1;
}

/**
 * The rest clock's once-only cues: the target reached, and 120 s past it. Both reset when
 * the clock restarts (a new `restFrom`).
 */
export class RestWatch {
  private from = -1;
  private doneFired = false;
  private longFired = false;

  /** Takes the clock as it is without cueing what is already past (opening the screen). */
  prime(w: Pick<Workout, 'restFrom' | 'restFor'>, now: number): void {
    this.from = w.restFrom;
    const e = restElapsed(w, now);
    this.doneFired = e >= 0 && e >= w.restFor;
    this.longFired = e >= 0 && e >= w.restFor + REST_LONG;
  }

  check(w: Pick<Workout, 'restFrom' | 'restFor'>, now: number): { done: boolean; long: boolean } {
    if (w.restFrom !== this.from) {
      this.from = w.restFrom;
      this.doneFired = false;
      this.longFired = false;
    }
    const e = restElapsed(w, now);
    if (e < 0) return { done: false, long: false };
    const done = !this.doneFired && e >= w.restFor;
    const long = !this.longFired && e >= w.restFor + REST_LONG;
    if (done) this.doneFired = true;
    if (long) this.longFired = true;
    return { done, long };
  }
}

// ---------------------------------------------------------------------------
// Brick's pacing.

/**
 * At most one new line per CHATTER_GAP seconds. A line asked for sooner waits, and a newer
 * one replaces it; when it is said it replaces whatever is still typing.
 */
export class Chatter<T> {
  private last = -Infinity;
  private pending: T | null = null;

  /** The line to say now, or null if it has to wait. */
  offer(line: T, t: number): T | null {
    if (t - this.last >= CHATTER_GAP) {
      this.last = t;
      this.pending = null;
      return line;
    }
    this.pending = line;
    return null;
  }

  /** A waiting line whose turn has come, or null. */
  poll(t: number): T | null {
    if (this.pending === null || t - this.last < CHATTER_GAP) return null;
    const p = this.pending;
    this.pending = null;
    this.last = t;
    return p;
  }
}
