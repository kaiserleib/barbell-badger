import { beforeEach, describe, expect, it } from 'vitest';
import {
  BRICK_LINE_WIDTH,
  BRICK_LINES,
  BRICK_MAX_ROWS,
  fillLine,
  PLACEHOLDER_MAX,
  wrapLine,
  type BrickMood,
} from '../content/brick';
import { getFont, measure } from '../gfx/font';
import { homeMood, lineFor, pickFresh, resetLines, rowsLength, typedChars } from '.';

const att = (
  o: Partial<{ streak: number; lost: number; overdue: number; since: number; total: number }>,
) => ({
  streak: 0,
  lost: 0,
  overdue: 0,
  since: 1,
  total: 1,
  ...o,
});

describe('Brick lines', () => {
  beforeEach(() => resetLines());

  it('fit the bubble with every placeholder at its longest', () => {
    for (const [mood, lines] of Object.entries(BRICK_LINES)) {
      for (const line of lines) {
        const rows = wrapLine(fillLine(line, PLACEHOLDER_MAX), BRICK_LINE_WIDTH);
        expect(rows.length, `${mood}: ${line}`).toBeLessThanOrEqual(BRICK_MAX_ROWS);
        for (const row of rows) expect(measure(row), row).toBeLessThanOrEqual(150);
      }
    }
  });

  it('use only characters the ui font draws', () => {
    const f = getFont('ui');
    for (const lines of Object.values(BRICK_LINES))
      for (const line of lines)
        for (const ch of fillLine(line, PLACEHOLDER_MAX)) {
          const code = ch.charCodeAt(0);
          const has = ch === ' ' || (code < 128 ? !!f.ascii[code] : f.extra.has(code));
          expect(has, `${ch} in ${line}`).toBe(true);
        }
  });

  it('never repeat the same line twice in a row for a mood', () => {
    const mood: BrickMood = 'setMade';
    let last = '';
    for (let i = 0; i < 50; i++) {
      const line = lineFor(mood, {}, (i * 0.37) % 1).join(' ');
      expect(line).not.toBe(last);
      last = line;
    }
  });

  it('pickFresh skips the last index and stays in range', () => {
    expect(pickFresh(1, 0, 0.9)).toBe(0);
    for (let last = 0; last < 4; last++)
      for (let k = 0; k < 10; k++) {
        const i = pickFresh(4, last, k / 10);
        expect(i).not.toBe(last);
        expect(i).toBeGreaterThanOrEqual(0);
        expect(i).toBeLessThan(4);
      }
  });

  it('fills placeholders', () => {
    const rows = lineFor('amrap', { n: 12 });
    expect(rows.join(' ')).toContain('12');
  });
});

describe('typing', () => {
  it('types at a steady rate and stops at the end', () => {
    expect(typedChars(20, 0)).toBe(0);
    expect(typedChars(20, 0.1)).toBe(4);
    expect(typedChars(20, 9)).toBe(20);
    expect(rowsLength(['AB', 'CDE'])).toBe(5);
  });
});

describe('home mood', () => {
  it('greets a new lifter', () => {
    expect(homeMood(att({ since: -1, total: 0 })).mood).toBe('first');
  });
  it('admires a streak and is done for the day after a workout', () => {
    expect(homeMood(att({ streak: 6, since: 2 }))).toMatchObject({
      mood: 'streak',
      n: 6,
      pose: 'flex',
    });
    expect(homeMood(att({ streak: 2, since: 1 })).mood).toBe('streak');
    expect(homeMood(att({ streak: 1, since: 1 })).mood).toBe('greet');
    expect(homeMood(att({ streak: 3, since: 0 })).mood).toBe('today');
  });
  it('teases harder the later it gets, then falls asleep', () => {
    expect(homeMood(att({ overdue: 1, since: 4 }))).toMatchObject({ mood: 'late', n: 1 });
    expect(homeMood(att({ overdue: 4, since: 7 }))).toMatchObject({ mood: 'later', n: 7 });
    expect(homeMood(att({ overdue: 9, since: 12 })).mood).toBe('latest');
    expect(homeMood(att({ overdue: 20, since: 23 }))).toMatchObject({
      mood: 'asleep',
      pose: 'sleep',
    });
  });
});
