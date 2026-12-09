import { describe, expect, it, vi } from 'vitest';
import { measure } from '../gfx/font';
import { defaultCustom, LIFTS, type LogEntry } from '../lift';
import { copyCustom, freeDayName, slotLabel } from './CustomScene';
import { entryLines, linesHeight, setText } from './EntryOverlay';
import { entryLifts, entryVerdict } from './HistoryScene';
import { pickerRows } from './LiftPickerOverlay';
import { slotRule, stepSlot } from './SlotOverlay';

// The editors' pure helpers only; routing isn't needed (and pulls in every scene).
vi.mock('./flow', () => ({ flow: {} }));

const entry = (done: number[]): LogEntry => ({
  at: 0,
  day: 0,
  program: '5x5',
  dayName: 'WORKOUT A',
  unit: 'lb',
  lifts: [{ lift: 'squat', sets: done.map((d) => ({ weight: 185, reps: 5, done: d })) }],
  changes: [{ track: 'squat', lift: 'squat', from: 185, to: 190, kind: 'up' }],
});

describe('history rows', () => {
  it('judge a workout made, missed or partial', () => {
    expect(entryVerdict(entry([5, 5, 5]))).toBe('made');
    expect(entryVerdict(entry([5, 4, 5]))).toBe('missed');
    expect(entryVerdict(entry([5, -1, 5]))).toBe('partial');
  });
  it('name the lifts, or as many as fit and a count of the rest', () => {
    expect(entryLifts(entry([5]))).toBe('SQUAT');
    expect(entryLifts(entry([5]), 3)).toBe('1 LIFTS');
    const many: LogEntry = {
      ...entry([5]),
      lifts: ['squat', 'bench', 'row', 'ohp', 'deadlift', 'curl', 'pullup', 'leg_press'].map(
        (lift) => ({ lift, sets: [] }),
      ),
    };
    const line = entryLifts(many);
    expect(line).toMatch(/^SQUAT, BENCH PRESS, .* \+\d$/);
    expect(measure(line, 'small')).toBeLessThanOrEqual(200);
  });
  it('lay out sets and changes for the detail view', () => {
    const lines = entryLines(entry([5, 5, 4, -1]));
    expect(lines[0]?.text).toBe('SQUAT');
    expect(lines[1]?.pieces?.map((p) => p.text)).toEqual(['185×5', '185×5', '185×4', '185×-']);
    const next = lines.findIndex((l) => l.text === 'NEXT TIME');
    expect(lines[next + 1]).toMatchObject({ text: 'SQUAT', right: '185 → 190 LB' });
    expect(linesHeight(lines)).toBe(lines.length * 10 + 6);
  });
  it('wrap long rows of sets to the panel', () => {
    const lines = entryLines(entry(Array.from({ length: 10 }, () => 50)));
    const rows = lines.filter((l) => l.pieces);
    expect(rows.length).toBeGreaterThan(1);
    for (const row of rows) {
      const w = (row.pieces ?? []).reduce((a, p) => a + measure(p.text, 'small') + 5, -5);
      expect(w).toBeLessThanOrEqual(204);
    }
    expect(rows.flatMap((r) => r.pieces ?? []).length).toBe(10);
  });
  it('read a bodyweight set as BW', () => {
    expect(setText({ weight: 0, reps: 10, done: 12 })).toBe('BW×12');
  });
});

describe('slot editor', () => {
  const s = { lift: 'squat', sets: 3, min: 5, max: 5, inc: 5 };
  it('keeps max at or above min and clamps sets', () => {
    expect(stepSlot(s, 'min', 1)).toMatchObject({ min: 6, max: 6 });
    expect(stepSlot(s, 'max', -1)).toMatchObject({ max: 5 });
    expect(stepSlot({ ...s, sets: 10 }, 'sets', 1).sets).toBe(10);
  });
  it('steps the increment through the offered values', () => {
    expect(stepSlot(s, 'inc', 1).inc).toBe(10);
    expect(stepSlot(s, 'inc', -1).inc).toBe(2.5);
    expect(stepSlot({ ...s, inc: 7 }, 'inc', 1).inc).toBe(10);
    expect(stepSlot({ ...s, inc: 7 }, 'inc', -1).inc).toBe(5);
  });
  it('explains the rule', () => {
    expect(slotRule(s)[0]).toContain('WEIGHT');
    expect(slotRule({ ...s, max: 8 })[0]).toContain('REPS');
    expect(slotLabel({ ...s, max: 8 })).toBe('3×5-8');
  });
});

describe('custom editor', () => {
  it('copies deeply and names new days', () => {
    const c = defaultCustom();
    const k = copyCustom(c);
    k.days[0]?.slots.pop();
    expect(c.days[0]?.slots.length).toBe(3);
    expect(freeDayName(c)).toBe('DAY C');
  });
  it('lists every lift once in the picker', () => {
    expect(pickerRows(LIFTS).rows.length).toBe(LIFTS.length);
  });
});
