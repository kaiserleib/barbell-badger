import { afterEach, describe, expect, it } from 'vitest';
import {
  createDefaultSave,
  getSave,
  getSettings,
  onSaveChange,
  openWorkout,
  saveWorkout,
  setUnit,
  trackStates,
  chooseProgram,
  completeWorkout,
  currentProgram,
  resetSave,
  resetSaveForTests,
  updateSettings,
  useMemorySave,
} from './index';
import { isMilestone, withDone, type Workout } from '../lift';

afterEach(() => resetSaveForTests());

describe('save API', () => {
  it('starts on defaults and never throws before boot', () => {
    expect(getSave()).toEqual(createDefaultSave());
  });

  it('updateSettings merges and repairs', () => {
    updateSettings({ musicVolume: 5, haptics: false });
    expect(getSettings().musicVolume).toBe(1);
    expect(getSettings().haptics).toBe(false);
  });

  it('runs a program: choose, work out, finish, move on', () => {
    chooseProgram('5x5', { squat: 135 });
    expect(currentProgram()?.id).toBe('5x5');
    expect(trackStates().squat?.weight).toBe(135);
    const w = openWorkout(0);
    expect(w?.dayName).toBe('WORKOUT A');
    expect(openWorkout(1)).toBe(w);
    let done = w as Workout;
    done.lifts.forEach((l, li) =>
      l.sets.forEach((s, si) => (done = withDone(done, li, si, s.reps))),
    );
    saveWorkout(done);
    const f = completeWorkout(isMilestone, Date.UTC(2026, 11, 7, 18));
    expect(f?.entry.changes[0]).toMatchObject({ lift: 'squat', from: 135, to: 140 });
    expect(f?.after.streak).toBe(1);
    expect(getSave().progress).toMatchObject({ nextDay: 1, workout: null });
    expect(getSave().progress.history).toHaveLength(1);
    expect(getSave().stats.workouts).toBe(1);
    expect(trackStates().squat?.weight).toBe(140);
  });

  it('switches units, converting the weights', () => {
    chooseProgram('5x5', { squat: 225 });
    setUnit('kg');
    expect(getSettings()).toMatchObject({ unit: 'kg', bar: 20, smallest: 1.25 });
    expect(trackStates().squat?.weight).toBe(102.5);
  });

  it('notifies listeners across a memory-save swap', () => {
    const seen: number[] = [];
    onSaveChange((s) => seen.push(s.progress.nextDay));
    const crafted = createDefaultSave();
    crafted.progress.nextDay = 1;
    useMemorySave(crafted);
    expect(seen).toEqual([1]);
  });

  it('a save made before the programs were renamed still opens its program', () => {
    // The ids are the save keys; only the display names changed.
    const names: Record<string, string> = {
      '5x5': '5×5 LINEAR',
      madcow: 'ANGRY BOVINE',
      '531': '4-WEEK WAVE',
      '531bbb': '4-WEEK WAVE + 5×10',
    };
    for (const [id, name] of Object.entries(names)) {
      const old = createDefaultSave();
      old.progress.program = id;
      useMemorySave(JSON.parse(JSON.stringify(old)) as typeof old);
      expect(currentProgram()?.id).toBe(id);
      expect(currentProgram()?.name).toBe(name);
      expect(openWorkout(0)?.program).toBe(id);
    }
  });

  it('resetSave wipes progress and settings', async () => {
    chooseProgram('madcow', {});
    updateSettings({ sfxVolume: 0 });
    await resetSave();
    expect(getSave()).toEqual(createDefaultSave());
  });
});
