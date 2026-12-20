// The workout screen, drawn by the real scene from crafted saves: the `lifting` save at the
// shortest and tallest buffer, an Angry Bovine medium day (weights under the circles) and a custom
// day of 8 lifts (the list scrolls). Display only: nothing here takes input.
import '../../src/art';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { VOID } from '../../src/gfx/palette';
import {
  customToProgram,
  MADCOW,
  newSlot,
  startStates,
  startWorkout,
  type CustomProgram,
  type Gear,
} from '../../src/lift';
import { createDefaultSave, getSave, useMemorySave, type SaveData } from '../../src/meta';
import { WorkoutScene } from '../../src/scenes/WorkoutScene';
import { debugSave } from '../../src/ui';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const GEAR: Gear = { unit: 'lb', bar: 45, smallest: 2.5 };

function madcowMedium(now: number): SaveData {
  const s = createDefaultSave();
  const tracks = startStates(MADCOW, GEAR);
  const w = startWorkout(MADCOW, 2, tracks, GEAR, now - 900_000);
  const squat = w.lifts[0];
  // Squat done through the triple, the last ramp set one short.
  if (squat)
    squat.sets = squat.sets.map((set, i) =>
      i < 5 ? { ...set, done: i === 3 ? set.reps - 1 : set.reps } : set,
    );
  s.progress = {
    ...s.progress,
    program: MADCOW.id,
    nextDay: 2,
    tracks,
    workout: { ...w, restFrom: now - 200_000, restFor: 180 },
  };
  return s;
}

function customEight(now: number): SaveData {
  const lifts = ['squat', 'bench', 'row', 'ohp', 'curl', 'db_lateral', 'pullup', 'leg_press'];
  const c: CustomProgram = {
    perWeek: 3,
    days: [{ name: 'DAY A', slots: lifts.map((l) => newSlot(l)) }],
  };
  const p = customToProgram(c);
  const s = createDefaultSave();
  const tracks = startStates(p, GEAR);
  s.progress = {
    ...s.progress,
    program: p.id,
    custom: c,
    nextDay: 0,
    tracks,
    workout: startWorkout(p, 0, tracks, GEAR, now - 60_000),
  };
  return s;
}

registerGallerySection('Workout', (root, g) => {
  const now = Date.now();
  const views: { name: string; save: SaveData; h: number }[] = [
    { name: 'lifting, h=400', save: debugSave('lifting', now), h: 400 },
    { name: 'lifting, h=520', save: debugSave('lifting', now), h: 520 },
    { name: 'Angry Bovine medium day', save: madcowMedium(now), h: 400 },
    { name: 'Custom, 8 lifts', save: customEight(now), h: 400 },
  ];
  const grid = el('div', { class: 'grid' });
  // The save API is app-wide, so each view swaps its own save in before it draws.
  const live = views.map((v) => {
    useMemorySave(v.save);
    const scene = new WorkoutScene();
    scene.enter();
    const c = pixelCanvas(240, v.h, Math.min(g.zoom, 2), VOID.void);
    grid.append(el('div', { class: 'card' }, el('h3', { text: v.name }), c.canvas));
    return { ...v, scene, c, r: new CanvasRenderer(c.ctx), current: getSave() };
  });
  root.append(grid);
  g.animate((dt) => {
    for (const v of live) {
      if (getSave() !== v.current) {
        useMemorySave(v.save);
        v.current = getSave();
      }
      v.scene.update(Math.min(dt, 0.05));
      v.scene.render(v.r);
    }
  });
});
