// Rounding and plates. Weights are kept in the user's unit and rounded to what can be
// loaded: two of the smallest plate on a bar.
import type { Equipment, Unit } from './types';

export const LB_PER_KG = 2.2046226218;

export const PLATES: Readonly<Record<Unit, readonly number[]>> = {
  lb: [45, 35, 25, 10, 5, 2.5, 1.25],
  kg: [25, 20, 15, 10, 5, 2.5, 1.25],
};

export const DEFAULT_BAR: Readonly<Record<Unit, number>> = { lb: 45, kg: 20 };
export const DEFAULT_SMALLEST: Readonly<Record<Unit, number>> = { lb: 2.5, kg: 1.25 };

/** The step a weight is rounded to: a pair of the smallest plate. */
export function stepFor(smallest: number): number {
  return smallest * 2;
}

/** Nearest multiple of `step`; ties round down so a lift never jumps a step by rounding. */
export function roundTo(w: number, step: number): number {
  if (!(step > 0)) return w;
  const n = w / step;
  const r = Math.round(n - 1e-9);
  return Math.max(0, +(r * step).toFixed(3));
}

/** A weight rounded for its equipment: never below the bar on a barbell. */
export function roundWeight(w: number, equipment: Equipment, step: number, bar: number): number {
  const r = roundTo(w, step);
  return equipment === 'barbell' ? Math.max(bar, r) : r;
}

/** Pounds of increment in this unit (5 lb ↔ 2.5 kg). */
export function incIn(unit: Unit, lbInc: number): number {
  return unit === 'kg' ? lbInc / 2 : lbInc;
}

/** A starting weight given in pounds, in this unit and rounded. */
export function startIn(unit: Unit, lb: number, step: number): number {
  return unit === 'kg' ? roundTo(lb / LB_PER_KG, step) : lb;
}

export function convert(w: number, from: Unit, to: Unit): number {
  if (from === to) return w;
  return to === 'kg' ? w / LB_PER_KG : w * LB_PER_KG;
}

/**
 * Plates for one side of the bar, heaviest first. Uses the standard plates down to
 * `smallest`; whatever can't be made up is left in `rest`.
 */
export function platesPerSide(
  total: number,
  bar: number,
  unit: Unit,
  smallest: number,
): { plates: number[]; rest: number } {
  let side = (total - bar) / 2;
  const plates: number[] = [];
  if (side <= 0) return { plates, rest: 0 };
  for (const plate of PLATES[unit]) {
    if (plate < smallest - 1e-9) break;
    while (side >= plate - 1e-9) {
      plates.push(plate);
      side -= plate;
    }
  }
  return { plates, rest: Math.max(0, +side.toFixed(3)) };
}

/** "185", "92.5", "1.25": no trailing zeros. */
export function fmtWeight(w: number): string {
  return String(+w.toFixed(2));
}
