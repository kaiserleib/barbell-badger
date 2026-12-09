// The program list and start-weight screens' pure parts: which cards to show, what the
// note under the header says, where each track's weight starts and how a press moves it.
import {
  BUILT_IN,
  CUSTOM_ID,
  customToProgram,
  fmtWeight,
  incIn,
  liftById,
  startStates,
  stepFor,
  type CustomProgram,
  type Gear,
  type Program,
  type TrackBasis,
  type TrackState,
  type Unit,
} from '../lift';

export interface ProgramCard {
  /** Menu item id: `p:{id}` for a built-in, `custom` for the user's own. */
  item: string;
  program: string;
  name: string;
  blurb: [string, string];
  perWeek: number;
  current: boolean;
}

function blurbLines(b: string): [string, string] {
  const [a = '', c = ''] = b.split('\n');
  return [a, c];
}

/** Every built-in, then CUSTOM, flagged with the one the save runs now. */
export function programCards(custom: CustomProgram, current: string): ProgramCard[] {
  const card = (p: Program, item: string): ProgramCard => ({
    item,
    program: p.id,
    name: p.name,
    blurb: blurbLines(p.blurb),
    perWeek: p.perWeek,
    current: p.id === current,
  });
  return [...BUILT_IN.map((p) => card(p, `p:${p.id}`)), card(customToProgram(custom), CUSTOM_ID)];
}

/** What the stored weights mean. A program's tracks share one basis; custom is always `work`. */
export function programBasis(p: Program): TrackBasis {
  if (p.id === CUSTOM_ID) return 'work';
  return p.tracks[0]?.basis ?? 'work';
}

export const BASIS_NOTES: Readonly<Record<TrackBasis, readonly [string, string]>> = {
  work: ['YOUR WORKING WEIGHT', 'FOR EACH LIFT.'],
  top: ['YOUR HEAVIEST SET OF 5', 'FOR EACH LIFT.'],
  tm: ['TRAINING MAX: ABOUT 90%', 'OF YOUR ONE-REP MAX.'],
};

export function noteLines(p: Program): readonly [string, string] {
  return BASIS_NOTES[programBasis(p)];
}

export interface WeightRow {
  track: string;
  lift: string;
  weight: number;
}

/**
 * One row per track. `stored` is the save's track states when this is the current program;
 * otherwise (null) the program's own starts in the user's unit.
 */
export function weightRows(
  p: Program,
  gear: Gear,
  stored: Readonly<Record<string, TrackState>> | null,
): WeightRow[] {
  const starts = startStates(p, gear);
  return p.tracks.map((t) => ({
    track: t.id,
    lift: t.lift,
    weight: stored?.[t.id]?.weight ?? starts[t.id]?.weight ?? 0,
  }));
}

/**
 * One press: 5 lb or 2.5 kg, or a pair of the smallest plate when that is bigger, so the
 * screen never offers a weight the plates can't make.
 */
export function weightStep(gear: Gear): number {
  return Math.max(incIn(gear.unit, 5), stepFor(gear.smallest));
}

/** The lowest a lift's weight goes: the empty bar for a barbell, otherwise nothing added. */
export function weightFloor(lift: string, gear: Gear): number {
  return liftById(lift).equipment === 'barbell' ? gear.bar : 0;
}

/** The weight after one press up (dir > 0) or down. */
export function stepWeight(w: number, dir: number, lift: string, gear: Gear): number {
  const floor = weightFloor(lift, gear);
  const next = +(w + (dir > 0 ? 1 : -1) * weightStep(gear)).toFixed(3);
  return Math.max(floor, next);
}

/** "135 LB", "60 KG", or "BW" for a bodyweight lift with nothing added. */
export function weightText(w: number, lift: string, unit: Unit): string {
  if (w <= 0 && liftById(lift).equipment === 'bodyweight') return 'BW';
  return `${fmtWeight(w)} ${unit.toUpperCase()}`;
}

/** The rows' weights by track id, as `chooseProgram` takes them. */
export function weightsByTrack(rows: readonly WeightRow[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) out[r.track] = r.weight;
  return out;
}

/** Tracks whose weight differs from what is stored. */
export function changedTracks(
  rows: readonly WeightRow[],
  stored: Readonly<Record<string, TrackState>>,
): WeightRow[] {
  return rows.filter((r) => stored[r.track]?.weight !== r.weight);
}
