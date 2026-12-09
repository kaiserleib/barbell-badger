export type DebugSaveId = 'fresh' | 'all' | 'late' | 'asleep' | 'lifting';

export const DEBUG_SAVE_IDS: readonly DebugSaveId[] = ['fresh', 'all', 'late', 'asleep', 'lifting'];

export interface DebugFlags {
  /** Force the logical buffer height (400..520), for layout checks. */
  readonly h: number | null;
  /** Boot with a crafted in-memory save; the stored one is untouched. */
  readonly save: DebugSaveId | null;
  /** Start with audio muted, for automated/browser checks. */
  readonly mute: boolean;
}

function num(v: string | null): number | null {
  if (v === null || v.trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Dev builds only: a production URL can't swap in a crafted save. */
export function parseFlags(search: string, dev: boolean): DebugFlags {
  const q = new URLSearchParams(search);
  const save = q.get('save');
  return Object.freeze({
    h: dev ? num(q.get('h')) : null,
    save: dev && DEBUG_SAVE_IDS.includes(save as DebugSaveId) ? (save as DebugSaveId) : null,
    mute: dev && q.has('mute'),
  });
}

export const flags: DebugFlags = parseFlags(
  typeof location === 'undefined' ? '' : location.search,
  import.meta.env.DEV,
);
