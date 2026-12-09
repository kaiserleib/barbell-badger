import type { Unit } from '../lift';
import { getSettings, resetSave, updateSettings, type Settings } from '../meta';

/** A stepped numeric range: volumes, rest times. */
export interface Range {
  min: number;
  max: number;
  step: number;
}

export type SliderKey = 'musicVolume' | 'sfxVolume';

export interface SliderDef extends Range {
  key: SliderKey;
  label: string;
}

export const SLIDERS: readonly SliderDef[] = [
  { key: 'musicVolume', label: 'MUSIC', min: 0, max: 1, step: 0.2 },
  { key: 'sfxVolume', label: 'SFX', min: 0, max: 1, step: 0.2 },
];

export function sliderDef(id: string): SliderDef | undefined {
  return SLIDERS.find((d) => d.key === id);
}

/** Snaps to the slider's step grid and clamps; rounding keeps 0.6 + 0.2 from drifting. */
export function snapSetting(def: Range, v: number): number {
  const n = Math.round((v - def.min) / def.step);
  const out = def.min + n * def.step;
  return Math.round(Math.min(def.max, Math.max(def.min, out)) * 100) / 100;
}

/**
 * One step up or down from `v`. A value between grid lines (the 0.7 default on a 0.2
 * grid) moves to the nearest line in that direction rather than jumping past it.
 */
export function stepSetting(def: Range, v: number, dir: number): number {
  const pos = (v - def.min) / def.step;
  const n = dir > 0 ? Math.floor(pos + 1e-6) + 1 : Math.ceil(pos - 1e-6) - 1;
  return snapSetting(def, def.min + n * def.step);
}

/** Pips in a slider (one per step). */
export function pipTotal(def: SliderDef): number {
  return Math.round((def.max - def.min) / def.step);
}

/** Lit pips for a value; anything above the minimum lights at least one. */
export function pipCount(def: SliderDef, v: number): number {
  const n = Math.round((v - def.min) / def.step);
  return Math.min(pipTotal(def), v > def.min ? Math.max(1, n) : 0);
}

// ---------------------------------------------------------------------------
// The gym: bar, smallest plate and rest clocks.

/** Empty bars on offer, lightest first. */
export const BAR_OPTIONS: Readonly<Record<Unit, readonly number[]>> = {
  lb: [15, 25, 33, 35, 45],
  kg: [10, 15, 20],
};

/** Smallest plates on offer, lightest first. */
export const PLATE_OPTIONS: Readonly<Record<Unit, readonly number[]>> = {
  lb: [1.25, 2.5, 5],
  kg: [0.5, 1.25, 2.5],
};

/**
 * The next value in a list (lightest first), wrapping at both ends. A value that isn't in
 * the list (an old save's 40 lb bar) moves to the nearest entry in that direction.
 */
export function stepCycle(list: readonly number[], v: number, dir: number): number {
  const n = list.length;
  if (n === 0) return v;
  const i = list.indexOf(v);
  if (i >= 0) return list[(i + (dir > 0 ? 1 : -1) + n) % n] as number;
  if (dir > 0) return list.find((x) => x > v) ?? (list[0] as number);
  for (let j = n - 1; j >= 0; j--) if ((list[j] as number) < v) return list[j] as number;
  return list[n - 1] as number;
}

export type RestKey = 'restEasy' | 'restHard' | 'restFail';

export interface RestDef extends Range {
  key: RestKey;
  label: string;
}

/** Rest clock targets, in seconds; they stop at their ends rather than wrap. */
export const RESTS: readonly RestDef[] = [
  { key: 'restEasy', label: 'EASY REST', min: 30, max: 300, step: 15 },
  { key: 'restHard', label: 'HARD REST', min: 30, max: 600, step: 15 },
  { key: 'restFail', label: 'FAILED REST', min: 30, max: 600, step: 15 },
];

export function restDef(id: string): RestDef | undefined {
  return RESTS.find((d) => d.key === id);
}

/**
 * The settings patch for one step of a cycling row (`bar`, `smallest` or a rest key), or
 * null for any other row or when the value would not change. UNITS goes through `setUnit`
 * instead, since it converts every weight.
 */
export function gymStep(id: string, s: Readonly<Settings>, dir: number): Partial<Settings> | null {
  if (id === 'bar') {
    const bar = stepCycle(BAR_OPTIONS[s.unit], s.bar, dir);
    return bar === s.bar ? null : { bar };
  }
  if (id === 'smallest') {
    const smallest = stepCycle(PLATE_OPTIONS[s.unit], s.smallest, dir);
    return smallest === s.smallest ? null : { smallest };
  }
  const def = restDef(id);
  if (!def) return null;
  const v = stepSetting(def, s[def.key], dir);
  return v === s[def.key] ? null : { [def.key]: v };
}

/** RESET PROGRESS: erases the log, program, weights and stats; the settings stay as they are. */
export function eraseProgress(): Promise<void> {
  const keep = { ...getSettings() };
  const done = resetSave();
  updateSettings(keep);
  return done;
}
