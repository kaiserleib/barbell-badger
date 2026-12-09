// What the results screen says, worked out from a finished workout (pure: the scene draws it).
import type { BrickPose } from '../coach';
import type { BrickMood } from '../content/brick';
import { MINT, PINK, UI } from '../gfx/palette';
import { fmtWeight, liftName, type Change, type LogEntry } from '../lift';
import type { Finished } from '../meta';
import { countUp } from '../ui';

export type ResultsMood = Extract<
  BrickMood,
  'milestone' | 'comeback' | 'finishMissed' | 'finishPartial' | 'finishMade'
>;

export interface Verdict {
  mood: ResultsMood;
  /** The count for `{n}` (the milestone). */
  n: number;
  /** The pose he rests in on this screen. */
  base: BrickPose;
  /** A pose struck while the verdict is said, and for how long (s). */
  pose?: BrickPose;
  poseFor?: number;
  /** `cheer` plays: a milestone or a clean workout. */
  cheer: boolean;
}

export type SetsOutcome = 'made' | 'missed' | 'partial';

/** Any set short: missed; else any set left empty (or none at all): partial; else made. */
export function setsOutcome(e: LogEntry): SetsOutcome {
  let short = false;
  let empty = false;
  let any = false;
  for (const l of e.lifts) {
    for (const s of l.sets) {
      any = true;
      if (s.done < 0) empty = true;
      else if (s.done < s.reps) short = true;
    }
  }
  if (short) return 'missed';
  return empty || !any ? 'partial' : 'made';
}

/** The verdict: milestone > comeback > finishMissed > finishPartial > finishMade. */
export function verdict(f: Finished): Verdict {
  const sets = setsOutcome(f.entry);
  const cheer = f.milestone > 0 || sets === 'made';
  if (f.milestone > 0) return { mood: 'milestone', n: f.milestone, base: 'flex', cheer };
  if (f.before.streak === 0 && f.before.lost > 0)
    return { mood: 'comeback', n: 0, base: 'idle', cheer };
  if (sets === 'missed') return { mood: 'finishMissed', n: 0, base: 'idle', cheer };
  if (sets === 'partial') return { mood: 'finishPartial', n: 0, base: 'smug', cheer };
  return { mood: 'finishMade', n: 0, base: 'idle', pose: 'flex', poseFor: 3, cheer };
}

export interface ChangeLine {
  track: string;
  kind: Change['kind'];
  /** The lift's name, left. */
  name: string;
  /** "135 → 140 LB", or "SKIPPED", right. */
  value: string;
  /** "+5", "-20", or "" when nothing moved. */
  delta: string;
  color: string;
}

export const CHANGE_COLOR: Readonly<Record<Change['kind'], string>> = {
  up: MINT.base,
  same: UI.textDim,
  down: PINK.light,
  skip: UI.textDim,
};

function weightText(w: number): string {
  return w > 0 ? fmtWeight(w) : 'BW';
}

/**
 * One line per track, in the order the tracks first appear, each with its last change: a
 * track run by two slots in one workout moves twice, and only where it ends up matters.
 */
export function changeLines(e: LogEntry): ChangeLine[] {
  const last = new Map<string, Change>();
  for (const c of e.changes) last.set(c.track, c);
  const order: string[] = [];
  for (const c of e.changes) if (!order.includes(c.track)) order.push(c.track);
  const unit = e.unit.toUpperCase();
  return order.map((track) => {
    const c = last.get(track) as Change;
    const d = +(c.to - c.from).toFixed(2);
    return {
      track,
      kind: c.kind,
      name: liftName(c.lift),
      value: c.kind === 'skip' ? 'SKIPPED' : `${weightText(c.from)} → ${weightText(c.to)} ${unit}`,
      delta: c.kind === 'skip' || d === 0 ? '' : `${d > 0 ? '+' : ''}${fmtWeight(d)}`,
      color: CHANGE_COLOR[c.kind],
    };
  });
}

/** The lift named by the deload line: the first that went down, or null. */
export function deloadLift(lines: readonly ChangeLine[]): string | null {
  return lines.find((l) => l.kind === 'down')?.name ?? null;
}

/** "TIME 47:12" from start and finish (ms); an hour or more reads "TIME 1:05:09". */
export function timeString(started: number, at: number): string {
  const s = Math.max(0, Math.floor((at - started) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `TIME ${h}:${String(m).padStart(2, '0')}:${ss}` : `TIME ${m}:${ss}`;
}

/** The streak shown `t` seconds into a `dur`-second count from `from` to `to` (ease-out). */
export function streakShown(from: number, to: number, t: number, dur: number): number {
  return to <= from ? to : from + countUp(to - from, t, dur);
}
