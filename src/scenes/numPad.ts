// The number pad's pure part: what typing does to the value, whether OK can be pressed, and
// the line that says what will actually be used.
import type { UiChar } from '../input';
import { fmtWeight, roundWeight, stepFor, type Equipment, type Gear } from '../lift';

export type PadKey = UiChar;

/** Digits allowed before and after the decimal point. */
export const PAD_INT_DIGITS = 4;
export const PAD_FRAC_DIGITS = 1;

export interface PadState {
  text: string;
  /** The opening value is selected: the next key replaces it, as a calculator does after =. */
  fresh: boolean;
}

/** The pad as it opens on `value`, with `key` already typed when the pad was opened by one. */
export function padOpen(value: number, key?: PadKey): PadState {
  const s: PadState = { text: fmtWeight(value), fresh: true };
  return key === undefined ? s : padPress(s, key);
}

/** The state after one key. A key that would break the limits leaves it as it was. */
export function padPress(s: PadState, key: PadKey): PadState {
  const text = s.fresh ? '' : s.text;
  if (key === 'back') return { text: text.slice(0, -1), fresh: false };
  const dot = text.indexOf('.');
  if (key === '.') {
    if (dot >= 0) return { text, fresh: false };
    return { text: (text === '' ? '0' : text) + '.', fresh: false };
  }
  if (dot >= 0) {
    if (text.length - dot - 1 >= PAD_FRAC_DIGITS) return { text, fresh: false };
    return { text: text + key, fresh: false };
  }
  // A lone 0 is replaced, so "05" never shows.
  if (text === '0') return { text: key, fresh: false };
  if (text.length >= PAD_INT_DIGITS) return { text, fresh: false };
  return { text: text + key, fresh: false };
}

/** The typed number, or null when nothing is typed (OK is disabled then). */
export function padValue(s: PadState): number | null {
  if (s.text === '') return null;
  const n = Number(s.text);
  return Number.isFinite(n) ? n : null;
}

/** What the pad shows: the text, or a dim 0 when it is empty. */
export function padShown(s: PadState): { text: string; empty: boolean } {
  return s.text === '' ? { text: '0', empty: true } : { text: s.text, empty: false };
}

/**
 * The dim line under the value: "BAR IS 45" when the typed number is under the floor (the
 * bar), "ROUNDS TO 137.5" when it is off the grid, nothing when it is used as typed.
 */
export function snapNote(typed: number | null, used: number, min: number): string {
  if (typed === null) return '';
  if (min > 0 && typed < min - 1e-9) return `BAR IS ${fmtWeight(min)}`;
  if (Math.abs(used - typed) > 1e-9) return `ROUNDS TO ${fmtWeight(used)}`;
  return '';
}

/**
 * The weight a typed number becomes: the nearest pair of the smallest plate, never under the
 * bar on a barbell. The same grid and floor the −/+ buttons keep, and `setTrackWeight` stores.
 */
export function weightSnap(equipment: Equipment, gear: Gear): (n: number) => number {
  const step = stepFor(gear.smallest);
  return (n) => roundWeight(n, equipment, step, gear.bar);
}
