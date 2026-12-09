import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorkSet } from '../lift';
import {
  attendanceNow,
  currentProgram,
  gear,
  getSave,
  resetSaveForTests,
  setNextDay,
  trackStates,
  useMemorySave,
} from '../meta';
import { debugSave, type MenuItem } from '../ui';
import type { ConfirmData } from './ConfirmOverlay';
import { collapseLines, homeModel, liftSummary, type HomeModel } from './home';
import { HomeScene } from './HomeScene';

// Routing is replaced by spies: these tests drive the scene's items and check where it goes.
const flow = vi.hoisted(() => ({
  workout: vi.fn(),
  programs: vi.fn(),
  history: vi.fn(),
  settings: vi.fn(),
  confirm: vi.fn(),
}));
vi.mock('./flow', () => ({ flow }));

/** The scene laid out at height `h` without drawing (drawing needs a DOM canvas). */
function open(h: number): HomeScene {
  const s = new HomeScene();
  s.enter();
  layout(s, h);
  return s;
}

/** What render() does on the frame after `relayout()`. */
function layout(s: HomeScene, h: number): void {
  (s as unknown as { layout(w: number, h: number): void }).layout(240, h);
}

function items(s: HomeScene): readonly MenuItem[] {
  return s.menuItems();
}

function tap(s: HomeScene, id: string): void {
  const it = items(s).find((i) => i.id === id);
  if (!it) throw new Error(`no item ${id}`);
  const p = { id: 1, pointerType: 'touch', x: it.x + it.w / 2, y: it.y + it.h / 2 };
  s.onPointer({ ...p, type: 'down' });
  s.onPointer({ ...p, type: 'up' });
  s.update(1 / 60);
}

function overlaps(a: MenuItem, b: MenuItem): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

beforeEach(() => {
  for (const f of Object.values(flow)) f.mockReset();
});

describe('HomeScene', () => {
  it('fresh: START reads PICK A PROGRAM and opens the program list', () => {
    useMemorySave(debugSave('fresh'));
    const s = open(400);
    expect(items(s).map((i) => i.id)).toEqual([
      'brick',
      'start',
      'history',
      'programs',
      'settings',
    ]);
    tap(s, 'start');
    expect(flow.programs).toHaveBeenCalledOnce();
    expect(flow.workout).not.toHaveBeenCalled();
    expect(getSave().progress.workout).toBeNull();
  });

  it('all: START opens a new workout on the shown day', () => {
    useMemorySave(debugSave('all'));
    const s = open(400);
    tap(s, 'start');
    expect(flow.workout).toHaveBeenCalledOnce();
    expect(getSave().progress.workout?.dayName).toBe('WORKOUT A');
  });

  it('the day arrows cycle the days and persist the choice', () => {
    useMemorySave(debugSave('all'));
    const s = open(400);
    const day0 = getSave().progress.nextDay;
    tap(s, 'nextDay');
    expect(getSave().progress.nextDay).toBe((day0 + 1) % 2);
    tap(s, 'nextDay');
    expect(getSave().progress.nextDay).toBe(day0);
    tap(s, 'prevDay');
    expect(getSave().progress.nextDay).toBe((day0 + 1) % 2);
    tap(s, 'start');
    expect(getSave().progress.workout?.dayName).toBe('WORKOUT B');
  });

  it('lifting: no arrows; DISCARD asks first, then clears the workout', () => {
    useMemorySave(debugSave('lifting'));
    const s = open(400);
    const ids = items(s).map((i) => i.id);
    expect(ids).toContain('discard');
    expect(ids).not.toContain('prevDay');
    tap(s, 'discard');
    expect(flow.confirm).toHaveBeenCalledOnce();
    const data = flow.confirm.mock.calls[0]?.[0] as ConfirmData;
    expect(data.title).toBe('DISCARD?');
    expect(data.yes).toBe('DISCARD');
    expect(data.no).toBe('KEEP IT');
    expect(getSave().progress.workout).not.toBeNull();
    data.onYes();
    expect(getSave().progress.workout).toBeNull();
    s.update(1 / 60);
    layout(s, 400);
    expect(items(s).map((i) => i.id)).not.toContain('discard');
    expect(items(s).map((i) => i.id)).toContain('nextDay');
  });

  it('lifting: RESUME reopens the same workout', () => {
    useMemorySave(debugSave('lifting'));
    const before = getSave().progress.workout;
    const s = open(400);
    tap(s, 'start');
    expect(flow.workout).toHaveBeenCalledOnce();
    expect(getSave().progress.workout).toBe(before);
  });

  it('Esc does nothing', () => {
    useMemorySave(debugSave('all'));
    const s = open(400);
    s.onUi({ kind: 'pause' });
    s.update(1 / 60);
    for (const f of Object.values(flow)) expect(f).not.toHaveBeenCalled();
  });

  for (const save of ['fresh', 'all', 'lifting'] as const)
    for (const h of [400, 520])
      it(`${save} at h ${h}: items stay on screen and don't overlap`, () => {
        useMemorySave(debugSave(save));
        const list = items(open(h));
        for (const it of list) {
          expect(it.x).toBeGreaterThanOrEqual(0);
          expect(it.x + it.w).toBeLessThanOrEqual(240);
          expect(it.y + it.h).toBeLessThanOrEqual(h);
          expect(it.h).toBeGreaterThanOrEqual(22);
        }
        for (const a of list) for (const b of list) if (a !== b) expect(overlaps(a, b)).toBe(false);
      });
});

function model(): HomeModel {
  const s = getSave();
  return homeModel({
    program: currentProgram(),
    nextDay: s.progress.nextDay,
    states: trackStates(),
    gear: gear(),
    workout: s.progress.workout,
    attendance: attendanceNow(),
    workouts: s.stats.workouts,
    now: Date.now(),
  });
}

const sets = (weight: number, n = 3, reps = 10): WorkSet[] =>
  Array.from({ length: n }, () => ({ weight, reps, done: -1 }));

afterEach(() => resetSaveForTests());

describe('home model', () => {
  it('a fresh save has no program and Brick introduces himself', () => {
    useMemorySave(debugSave('fresh'));
    const m = model();
    expect(m.hasProgram).toBe(false);
    expect(m.start).toBe('PICK A PROGRAM');
    expect(m.lines).toEqual([]);
    expect(m.mood.mood).toBe('first');
    expect(m.streak).toBe(0);
    expect(m.workouts).toBe(0);
  });

  it("'all' previews WORKOUT A with three 5×5 lifts, a streak of 30 and Brick flexing", () => {
    useMemorySave(debugSave('all'));
    const m = model();
    expect(m.hasProgram).toBe(true);
    expect(m.inProgress).toBe(false);
    expect(m.dayName).toBe('WORKOUT A');
    expect(m.start).toBe('START');
    expect(m.lines).toHaveLength(3);
    for (const l of m.lines) expect(l.summary).toMatch(/^5×5 \d+ LB$/);
    expect(m.lines.map((l) => l.name)).toEqual(['SQUAT', 'BENCH PRESS', 'BARBELL ROW']);
    expect(m.streak).toBe(30);
    expect(m.workouts).toBe(30);
    expect(m.mood).toMatchObject({ mood: 'streak', n: 30, pose: 'flex' });
    // Previewing doesn't start a workout.
    expect(getSave().progress.workout).toBeNull();
  });

  it('the day arrows move the preview to the next day', () => {
    useMemorySave(debugSave('all'));
    setNextDay(model().day + 1);
    const m = model();
    expect(m.dayName).toBe('WORKOUT B');
    expect(m.lines[2]?.summary).toMatch(/^1×5 \d+ LB$/);
    setNextDay(m.day + 1);
    expect(model().dayName).toBe('WORKOUT A');
  });

  it("'lifting' resumes the workout in progress with its done/total count", () => {
    useMemorySave(debugSave('lifting'));
    const m = model();
    expect(m.inProgress).toBe(true);
    expect(m.start).toBe('RESUME');
    expect(m.progress).toBe('2/15 SETS');
    expect(m.dayName).toBe(getSave().progress.workout?.dayName);
  });

  it("'late' is smug about 'later' or 'latest'; 'asleep' sleeps", () => {
    useMemorySave(debugSave('late'));
    const late = model();
    expect(['later', 'latest']).toContain(late.mood.mood);
    expect(late.mood.pose).toBe('smug');
    expect(late.streak).toBe(0);
    expect(late.lost).toBe(30);
    useMemorySave(debugSave('asleep'));
    expect(model().mood).toMatchObject({ mood: 'asleep', pose: 'sleep', n: 20 });
  });

  it("a workout left from another program isn't resumed", () => {
    const s = debugSave('lifting');
    s.progress.workout = { ...s.progress.workout!, program: 'madcow' };
    useMemorySave(s);
    const m = model();
    expect(m.inProgress).toBe(false);
    expect(m.start).toBe('START');
  });
});

describe('home labels', () => {
  it('reads BW for a weight of 0', () => {
    expect(liftSummary(sets(0))).toBe('3×10 BW');
    expect(liftSummary(sets(185, 5, 5))).toBe('5×5 185');
    expect(liftSummary(sets(100))).toBe('3×10 100');
    expect(liftSummary(sets(100), 'kg')).toBe('3×10 100 KG');
    expect(liftSummary(sets(0), 'lb')).toBe('3×10 BW');
  });

  it('collapses lines past the fifth once there are more than six', () => {
    const lines = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ name: `L${i}`, summary: '5×5 100' }));
    expect(collapseLines(lines(6))).toHaveLength(6);
    const c = collapseLines(lines(8));
    expect(c).toHaveLength(6);
    expect(c[5]).toEqual({ name: '+3 MORE', summary: '', more: true });
  });
});
