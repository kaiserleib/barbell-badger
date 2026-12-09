// The weight overlay's arithmetic, kept apart from drawing so it can be tested: what the
// number means, how the buttons step it, which weights the lift would get from it, and the
// plates each of those takes.
import {
  fmtWeight,
  platesPerSide,
  prescribe,
  roundTo,
  stepFor,
  type Equipment,
  type Gear,
  type Slot,
  type TrackBasis,
  type TrackState,
  type WorkSet,
  waveWeek,
} from '../lift';

/** Plate lines shown before the rest collapse into "+n MORE". */
export const MAX_PLATE_LINES = 6;

/** What the edited number is, as the overlay labels it. */
export function basisLabel(basis: TrackBasis | undefined, equipment: Equipment): string {
  if (equipment === 'bodyweight') return 'ADDED WEIGHT';
  if (basis === 'tm') return 'TRAINING MAX';
  if (basis === 'top') return 'TOP SET';
  return 'WORK WEIGHT';
}

/** The lowest value: the bar for a barbell lift, otherwise nothing added. */
export function floorFor(equipment: Equipment, bar: number): number {
  return equipment === 'barbell' ? bar : 0;
}

export type StepId = 'minus10' | 'minus' | 'plus' | 'plus10';

/** How far a button moves the value: a pair of the smallest plate, or 10 lb / 5 kg. */
export function deltaFor(id: StepId, gear: Gear): number {
  const small = stepFor(gear.smallest);
  const big = gear.unit === 'kg' ? 5 : 10;
  switch (id) {
    case 'minus10':
      return -big;
    case 'minus':
      return -small;
    case 'plus':
      return small;
    case 'plus10':
      return big;
  }
}

/**
 * The value after a press. It lands on a multiple of the step, so a value left off the grid
 * (the smallest plate changed since it was stored) snaps back on the first press instead of
 * staying off it, and it never goes under `floor`.
 */
export function stepWeight(value: number, delta: number, step: number, floor: number): number {
  const n = (value + delta) / step;
  const snapped = (delta > 0 ? Math.floor(n + 1e-9) : Math.ceil(n - 1e-9)) * step;
  return Math.max(floor, +snapped.toFixed(3));
}

/** The lift's sets as they would be prescribed from `value`. */
export function setsFrom(slot: Slot, state: TrackState, value: number, gear: Gear): WorkSet[] {
  return prescribe(slot, { ...state, weight: value }, gear);
}

/** The distinct weights of those sets, lightest first. */
export function setWeights(slot: Slot, state: TrackState, value: number, gear: Gear): number[] {
  const out = [...new Set(setsFrom(slot, state, value, gear).map((s) => s.weight))];
  return out.sort((a, b) => a - b);
}

function sameWeights(a: readonly WorkSet[], b: readonly WorkSet[]): boolean {
  return (
    a.length === b.length && a.every((s, i) => Math.abs(s.weight - (b[i]?.weight ?? -1)) < 1e-6)
  );
}

/**
 * The value the overlay opens on: the stored track weight, unless today's sets were changed
 * with TODAY ONLY, in which case the value that gives today's sets (so reopening shows what is
 * on the bar, not what is stored). Falls back to the stored weight when nothing fits.
 */
export function startValue(
  slot: Slot,
  state: TrackState,
  today: readonly WorkSet[],
  gear: Gear,
): number {
  if (today.length === 0 || sameWeights(setsFrom(slot, state, state.weight, gear), today)) {
    return state.weight;
  }
  const s = slot.scheme;
  if (s.kind === 'straight' || s.kind === 'range') return today[0]?.weight ?? state.weight;
  const shares =
    s.kind === 'percent'
      ? [s.pct]
      : (s.kind === 'ramp' ? s.sets : (s.weeks[waveWeek(slot, state)] ?? [])).map((p) => p.pct);
  const top = Math.max(...shares);
  const heaviest = Math.max(...today.map((x) => x.weight));
  if (!(top > 0)) return state.weight;
  // Percentages round, so several values can give the same sets: take the nearest to the estimate.
  const step = stepFor(gear.smallest);
  const guess = roundTo(heaviest / top, step);
  for (let k = 0; k <= 12; k++) {
    for (const v of k === 0 ? [guess] : [guess - k * step, guess + k * step]) {
      if (v < 0) continue;
      if (sameWeights(setsFrom(slot, state, v, gear), today)) return v;
    }
  }
  return state.weight;
}

export interface PlateLine {
  weight: number;
  /** "185: 45 25 10 2.5", "45: EMPTY BAR". */
  text: string;
  /** What plates can't make up, per side: shown as "+1.25 OFF". */
  rest: number;
}

/** "45 45 45 45 10" reads "45×4 10": a heavy pull would not fit the panel otherwise. */
export function plateText(plates: readonly number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < plates.length;) {
    const p = plates[i] as number;
    let n = 1;
    while (plates[i + n] === p) n++;
    if (n >= 3) parts.push(`${fmtWeight(p)}×${n}`);
    else for (let j = 0; j < n; j++) parts.push(fmtWeight(p));
    i += n;
  }
  return parts.join(' ');
}

/** One line per weight with the plates for one side of the bar. */
export function plateLine(weight: number, gear: Gear): PlateLine {
  const head = `${fmtWeight(weight)}:`;
  if (weight <= gear.bar + 1e-9) return { weight, text: `${head} EMPTY BAR`, rest: 0 };
  const { plates, rest } = platesPerSide(weight, gear.bar, gear.unit, gear.smallest);
  const text = plates.length > 0 ? `${head} ${plateText(plates)}` : head;
  return { weight, text, rest };
}

/**
 * The plate lines for a lift: none unless it is on a barbell, at most MAX_PLATE_LINES, and
 * `more` counts the weights left out.
 */
export function plateLines(
  weights: readonly number[],
  equipment: Equipment,
  gear: Gear,
): { lines: PlateLine[]; more: number } {
  if (equipment !== 'barbell') return { lines: [], more: 0 };
  const lines = weights.slice(0, MAX_PLATE_LINES).map((w) => plateLine(w, gear));
  return { lines, more: Math.max(0, weights.length - MAX_PLATE_LINES) };
}
