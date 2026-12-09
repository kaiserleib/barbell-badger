// Picking what Brick says: a line for a mood, never the one he said last for that mood,
// with its placeholders filled and wrapped to the bubble.
import {
  BRICK_LINE_WIDTH,
  BRICK_LINES,
  BRICK_MAX_ROWS,
  fillLine,
  wrapLine,
  type BrickMood,
} from '../content/brick';

/** The last line index used per mood. Module-wide, so a new screen doesn't repeat the old one. */
const lastUsed = new Map<BrickMood, number>();

/**
 * An index into `count` lines that isn't `last`, from a [0, 1) random number. With one line,
 * that line.
 */
export function pickFresh(count: number, last: number, rand: number): number {
  if (count <= 1) return 0;
  if (last < 0 || last >= count) return Math.min(count - 1, Math.floor(rand * count));
  const i = Math.min(count - 2, Math.floor(rand * (count - 1)));
  return i >= last ? i + 1 : i;
}

export type LineVars = Readonly<Record<string, string | number>>;

/** A line for `mood`, filled and wrapped. */
export function lineFor(mood: BrickMood, vars: LineVars = {}, rand = Math.random()): string[] {
  const lines = BRICK_LINES[mood];
  const i = pickFresh(lines.length, lastUsed.get(mood) ?? -1, rand);
  lastUsed.set(mood, i);
  const text: Record<string, string> = {};
  for (const [k, v] of Object.entries(vars)) text[k] = String(v);
  const rows = wrapLine(fillLine(lines[i] ?? '', text), BRICK_LINE_WIDTH);
  if (rows.length > BRICK_MAX_ROWS) rows.length = BRICK_MAX_ROWS;
  return rows;
}

/** Forgets the lines used (tests). */
export function resetLines(): void {
  lastUsed.clear();
}
