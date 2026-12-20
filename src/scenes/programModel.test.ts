import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  defaultCustom,
  FIVE_BY_FIVE,
  FIVE_THREE_ONE,
  MADCOW,
  newTrackState,
  type Gear,
} from '../lift';
import { getSave, resetSaveForTests, useMemorySave } from '../meta';
import { debugSave } from '../ui';
import {
  changedTracks,
  noteLines,
  programBasis,
  programCards,
  stepWeight,
  weightRows,
  weightStep,
  weightText,
} from './programModel';

// The screens are driven headlessly at the bottom; routing is recorded instead of run.
const routes: { name: string; data?: unknown }[] = [];
vi.mock('./flow', () => {
  const rec =
    (name: string) =>
    (data?: unknown): void => {
      routes.push({ name, data });
    };
  return {
    flow: {
      home: rec('home'),
      programs: rec('programs'),
      startWeights: rec('startWeights'),
      custom: rec('custom'),
      confirm: rec('confirm'),
      closeOverlay: rec('closeOverlay'),
    },
  };
});

const LB: Gear = { unit: 'lb', bar: 45, smallest: 2.5 };
const KG: Gear = { unit: 'kg', bar: 20, smallest: 1.25 };

describe('program cards', () => {
  it('list the four built-ins, then custom, and flag the current one', () => {
    const cards = programCards(defaultCustom(), '531');
    expect(cards.map((c) => c.item)).toEqual(['p:5x5', 'p:madcow', 'p:531', 'p:531bbb', 'custom']);
    expect(cards.filter((c) => c.current).map((c) => c.program)).toEqual(['531']);
    expect(cards[0]?.blurb).toEqual([
      'THREE DAYS A WEEK. GO UP A STEP',
      'EVERY TIME YOU GET ALL 25.',
    ]);
    expect(cards[4]?.name).toBe('CUSTOM');
    expect(cards[4]?.perWeek).toBe(defaultCustom().perWeek);
  });
  it('flag none with no program yet', () => {
    expect(programCards(defaultCustom(), '').some((c) => c.current)).toBe(false);
  });
});

describe('notes by basis', () => {
  it('follow what the stored weight means', () => {
    expect(programBasis(FIVE_BY_FIVE)).toBe('work');
    expect(programBasis(MADCOW)).toBe('top');
    expect(programBasis(FIVE_THREE_ONE)).toBe('tm');
    expect(noteLines(FIVE_BY_FIVE)).toEqual(['YOUR WORKING WEIGHT', 'FOR EACH LIFT.']);
    expect(noteLines(MADCOW)).toEqual(['YOUR HEAVIEST SET OF 5', 'FOR EACH LIFT.']);
    expect(noteLines(FIVE_THREE_ONE)).toEqual(['TRAINING MAX: ABOUT 90%', 'OF YOUR ONE-REP MAX.']);
  });
  it('treat custom as working weights', () => {
    const custom = programCards(defaultCustom(), '')[4];
    expect(custom?.program).toBe('custom');
    expect(programBasis({ ...FIVE_THREE_ONE, id: 'custom' })).toBe('work');
  });
});

describe('initial weights', () => {
  it('start a new program at its own starts, in pounds', () => {
    const rows = weightRows(FIVE_THREE_ONE, LB, null);
    expect(rows.map((r) => [r.track, r.weight])).toEqual([
      ['ohp', 85],
      ['deadlift', 225],
      ['bench', 135],
      ['squat', 185],
    ]);
  });
  it('convert and round the starts in kilograms', () => {
    const rows = weightRows(FIVE_BY_FIVE, KG, null);
    // 45 lb is under the 20 kg bar, so it is the bar; 65 lb ≈ 29.5 → 30; 95 lb ≈ 43.1 → 42.5.
    expect(Object.fromEntries(rows.map((r) => [r.track, r.weight]))).toEqual({
      squat: 20,
      bench: 20,
      row: 30,
      ohp: 20,
      deadlift: 42.5,
    });
    for (const r of weightRows(MADCOW, KG, null)) expect((r.weight / 2.5) % 1).toBe(0);
  });
  it('show the stored weights for the current program', () => {
    const stored = { squat: newTrackState(225), bench: newTrackState(170) };
    const rows = weightRows(FIVE_BY_FIVE, LB, stored);
    expect(rows.find((r) => r.track === 'squat')?.weight).toBe(225);
    expect(rows.find((r) => r.track === 'bench')?.weight).toBe(170);
    // A track the save lacks falls back to the start.
    expect(rows.find((r) => r.track === 'row')?.weight).toBe(65);
  });
  it('report only the tracks that changed', () => {
    const stored = { squat: newTrackState(225), bench: newTrackState(170) };
    const rows = weightRows(FIVE_BY_FIVE, LB, stored).filter((r) => r.track !== 'row');
    expect(
      changedTracks(rows, { ...stored, ohp: newTrackState(45), deadlift: newTrackState(95) }),
    ).toEqual([]);
    const moved = rows.map((r) => (r.track === 'squat' ? { ...r, weight: 230 } : r));
    expect(
      changedTracks(moved, { ...stored, ohp: newTrackState(45), deadlift: newTrackState(95) }),
    ).toEqual([{ track: 'squat', lift: 'squat', weight: 230 }]);
  });
});

describe('stepping', () => {
  it('moves 5 lb or 2.5 kg a press', () => {
    expect(weightStep(LB)).toBe(5);
    expect(weightStep(KG)).toBe(2.5);
    expect(stepWeight(135, 1, 'squat', LB)).toBe(140);
    expect(stepWeight(135, -1, 'squat', LB)).toBe(130);
    expect(stepWeight(60, 1, 'squat', KG)).toBe(62.5);
    expect(stepWeight(62.5, -1, 'squat', KG)).toBe(60);
  });
  it('never takes a barbell under the bar', () => {
    expect(stepWeight(45, -1, 'squat', LB)).toBe(45);
    expect(stepWeight(50, -1, 'bench', LB)).toBe(45);
    expect(stepWeight(20, -1, 'ohp', KG)).toBe(20);
    expect(stepWeight(45, -1, 'squat', { ...LB, bar: 35 })).toBe(40);
  });
  it('never takes anything else under zero', () => {
    expect(stepWeight(0, -1, 'pullup', LB)).toBe(0);
    expect(stepWeight(5, -1, 'pullup', LB)).toBe(0);
    expect(stepWeight(2.5, -1, 'db_row', KG)).toBe(0);
    expect(stepWeight(0, 1, 'pullup', LB)).toBe(5);
  });
  it('steps a pair of the smallest plate when that is more', () => {
    expect(weightStep({ ...LB, smallest: 5 })).toBe(10);
    expect(weightStep({ ...LB, smallest: 1.25 })).toBe(5);
  });
  it('labels weights with the unit, and bodyweight at zero', () => {
    expect(weightText(135, 'squat', 'lb')).toBe('135 LB');
    expect(weightText(102.5, 'squat', 'kg')).toBe('102.5 KG');
    expect(weightText(0, 'pullup', 'lb')).toBe('BW');
    expect(weightText(10, 'pullup', 'lb')).toBe('10 LB');
    expect(weightText(0, 'db_row', 'lb')).toBe('0 LB');
  });
});

// ---------------------------------------------------------------------------
// The two screens, without a canvas: lay out, press items, run the queued route.

interface Driven {
  layout(w: number, h: number): void;
  menu: { items: { id: string }[]; focusId(id: string): void };
}

async function screens(): Promise<{
  ProgramScene: typeof import('./ProgramScene').ProgramScene;
  StartWeightsScene: typeof import('./StartWeightsScene').StartWeightsScene;
}> {
  const [a, b] = await Promise.all([import('./ProgramScene'), import('./StartWeightsScene')]);
  return { ProgramScene: a.ProgramScene, StartWeightsScene: b.StartWeightsScene };
}

function press(scene: object, id: string): void {
  const d = scene as unknown as Driven & {
    onUi(e: { kind: 'confirm' }): void;
    update(dt: number): void;
  };
  d.menu.focusId(id);
  d.onUi({ kind: 'confirm' });
  d.update(0.016);
}

function ids(scene: object): string[] {
  return (scene as unknown as Driven).menu.items.map((i) => i.id);
}

function open<T extends object>(scene: T, data?: unknown): T {
  (scene as unknown as { enter(d?: unknown): void }).enter(data);
  (scene as unknown as Driven).layout(240, 400);
  return scene;
}

describe('program screens (headless)', () => {
  beforeEach(() => {
    routes.length = 0;
  });
  afterEach(() => resetSaveForTests());

  it('fresh: lists four built-ins and custom; the 4-week wave takes four training maxes; START sets it up', async () => {
    const { ProgramScene, StartWeightsScene } = await screens();
    useMemorySave(debugSave('fresh'));
    const list = open(new ProgramScene());
    expect(ids(list)).toEqual(['back', 'p:5x5', 'p:madcow', 'p:531', 'p:531bbb', 'custom']);
    press(list, 'p:531');
    expect(routes.at(-1)).toEqual({ name: 'startWeights', data: { program: '531' } });

    const sw = open(new StartWeightsScene(), { program: '531' });
    expect(ids(sw).filter((i) => i.startsWith('r'))).toEqual(['r0', 'r1', 'r2', 'r3']);
    expect(ids(sw)).toContain('m3');
    expect(ids(sw)).toContain('p3');
    press(sw, 'p0'); // OHP 85 → 90
    press(sw, 'start');
    expect(routes.at(-1)?.name).toBe('home');
    const s = getSave();
    expect(s.progress.program).toBe('531');
    expect(s.progress.nextDay).toBe(0); // PRESS DAY
    expect(s.progress.tracks.ohp?.weight).toBe(90);
    expect(s.progress.tracks.squat?.weight).toBe(185);
  });

  it('all: CHANGE WEIGHTS shows the stored weights and SAVE keeps them and the rotation', async () => {
    const { ProgramScene, StartWeightsScene } = await screens();
    useMemorySave(debugSave('all'));
    const before = getSave().progress;
    const list = open(new ProgramScene());
    expect(ids(list)).toContain('weights');
    press(list, 'weights');
    expect(routes.at(-1)).toEqual({ name: 'startWeights', data: { program: '5x5' } });

    const sw = open(new StartWeightsScene(), { program: '5x5' });
    const rows = (sw as unknown as { rows: { track: string; weight: number }[] }).rows;
    for (const r of rows) expect(r.weight).toBe(before.tracks[r.track]?.weight);
    press(sw, 'start');
    expect(routes.at(-1)?.name).toBe('home');
    expect(getSave().progress.tracks).toEqual(before.tracks);
    expect(getSave().progress.nextDay).toBe(before.nextDay);

    const again = open(new StartWeightsScene(), { program: '5x5' });
    press(again, 'm0');
    press(again, 'start');
    const squat = before.tracks.squat;
    expect(getSave().progress.tracks.squat).toEqual({ ...squat, weight: (squat?.weight ?? 0) - 5 });
    expect(getSave().progress.nextDay).toBe(before.nextDay);
  });

  it('lifting: switching asks first, and only SWITCH drops the workout', async () => {
    const { StartWeightsScene } = await screens();
    useMemorySave(debugSave('lifting'));
    const sw = open(new StartWeightsScene(), { program: 'madcow' });
    press(sw, 'start');
    const ask = routes.at(-1);
    expect(ask?.name).toBe('confirm');
    const q = ask?.data as {
      title: string;
      lines: string[];
      yes: string;
      no: string;
      onYes(): void;
    };
    expect([q.title, ...q.lines, q.yes, q.no]).toEqual([
      'SWITCH?',
      'THE WORKOUT IN PROGRESS',
      'IS DROPPED. HISTORY STAYS.',
      'SWITCH',
      'CANCEL',
    ]);
    expect(getSave().progress.program).toBe('5x5');
    expect(getSave().progress.workout).not.toBeNull();
    q.onYes();
    expect(getSave().progress.program).toBe('madcow');
    expect(getSave().progress.workout).toBeNull();
    expect(getSave().progress.history.length).toBe(30);
    expect(routes.at(-1)?.name).toBe('home');
  });

  it('lifting: SAVE on the current program keeps the workout, re-prescribed', async () => {
    const { StartWeightsScene } = await screens();
    useMemorySave(debugSave('lifting'));
    const w0 = getSave().progress.workout;
    const first = w0?.lifts[0];
    const sw = open(new StartWeightsScene(), { program: '5x5' });
    const rows = (sw as unknown as { rows: { track: string }[] }).rows;
    const k = rows.findIndex((r) => r.track === first?.track);
    press(sw, `p${k}`);
    press(sw, 'start');
    expect(routes.at(-1)?.name).toBe('home');
    const w1 = getSave().progress.workout;
    expect(w1).not.toBeNull();
    expect(w1?.lifts[0]?.sets[0]?.weight).toBe((first?.sets[0]?.weight ?? 0) + 5);
    expect(w1?.lifts[0]?.sets.map((s) => s.done)).toEqual(first?.sets.map((s) => s.done));
  });

  it('custom goes to the editor; back goes home', async () => {
    const { ProgramScene } = await screens();
    useMemorySave(debugSave('fresh'));
    press(open(new ProgramScene()), 'custom');
    expect(routes.at(-1)?.name).toBe('custom');
    press(open(new ProgramScene()), 'back');
    expect(routes.at(-1)?.name).toBe('home');
  });
});
