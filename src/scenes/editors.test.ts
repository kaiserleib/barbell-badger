import { describe, expect, it, vi } from 'vitest';
import { defaultCustom, LIFTS, type LogEntry } from '../lift';
import { copyCustom, freeDayName, slotLabel } from './CustomScene';
import { entryLines } from './EntryOverlay';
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
  it('name the lifts, or count them when they do not fit', () => {
    expect(entryLifts(entry([5]))).toBe('SQUAT');
    expect(entryLifts(entry([5]), 3)).toBe('1 LIFTS');
  });
  it('lay out sets and changes for the detail view', () => {
    const lines = entryLines(entry([5, 5, 4]));
    expect(lines[0]?.text).toBe('SQUAT');
    expect(lines[1]?.pieces?.map((p) => p.text)).toEqual(['185×5', '185×5', '185×4']);
    expect(lines.some((l) => l.text.includes('185→190'))).toBe(true);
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
