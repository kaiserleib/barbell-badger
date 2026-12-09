// The training log, drawn by the real scenes from crafted saves: the list on `all` at both
// heights, the empty list on `fresh`, an entry with a missed rep and a deload, and a long
// custom entry whose body scrolls. Display only: nothing here takes input.
import '../../src/art';
import type { Scene } from '../../src/engine/scene';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { VOID } from '../../src/gfx/palette';
import {
  customToProgram,
  dayNumber,
  finishWorkout,
  newSlot,
  startStates,
  startWorkout,
  type CustomProgram,
  type Gear,
} from '../../src/lift';
import { getSave, useMemorySave, type SaveData } from '../../src/meta';
import { EntryOverlay } from '../../src/scenes/EntryOverlay';
import { HistoryScene } from '../../src/scenes/HistoryScene';
import { debugSave } from '../../src/ui';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const GEAR: Gear = { unit: 'lb', bar: 45, smallest: 2.5 };

/** `all` plus one 8-lift custom workout of 10 sets each, some short and some skipped. */
function withLongEntry(now: number): SaveData {
  const s = debugSave('all', now);
  const c: CustomProgram = {
    perWeek: 3,
    days: [
      {
        name: 'DAY A',
        slots: ['squat', 'bench', 'row', 'ohp', 'curl', 'db_lateral', 'pullup', 'leg_press'].map(
          (l) => ({ ...newSlot(l), sets: 10, min: 8, max: 12 }),
        ),
      },
    ],
  };
  const p = customToProgram(c);
  const tracks = startStates(p, GEAR);
  const w = startWorkout(p, 0, tracks, GEAR, now - 4_000_000);
  w.lifts.forEach((l, li) =>
    l.sets.forEach((x, si) => (x.done = li === 7 ? -1 : si === 9 ? x.reps - 2 : (x.max ?? x.reps))),
  );
  const r = finishWorkout(p, tracks, w, GEAR, now - 600_000, dayNumber(new Date(now)));
  s.progress = { ...s.progress, history: [...s.progress.history, r.entry] };
  return s;
}

interface View {
  name: string;
  save: SaveData;
  h: number;
  make: () => Scene;
}

registerGallerySection('History', (root, g) => {
  const now = Date.now();
  const all = debugSave('all', now);
  const long = withLongEntry(now);
  // The newest entry with a missed rep (every seventh workout misses one).
  const missed = [...all.progress.history]
    .reverse()
    .find((e) => e.lifts.some((l) => l.sets.some((x) => x.done >= 0 && x.done < x.reps)));
  const entry = (at: number | undefined) => () => {
    const o = new EntryOverlay();
    o.enter({ at: at ?? 0 });
    return o;
  };
  const list = () => {
    const s = new HistoryScene();
    s.enter();
    return s;
  };
  const views: View[] = [
    { name: 'all, h=400', save: all, h: 400, make: list },
    { name: 'all, h=520', save: all, h: 520, make: list },
    { name: 'fresh (empty)', save: debugSave('fresh', now), h: 400, make: list },
    { name: 'entry with a missed rep', save: all, h: 400, make: entry(missed?.at) },
    {
      name: 'custom 8×10 entry (scrolls), h=400',
      save: long,
      h: 400,
      make: entry(long.progress.history.at(-1)?.at),
    },
  ];
  const grid = el('div', { class: 'grid' });
  // The save API is app-wide, so each view swaps its own save in before it draws.
  const live = views.map((v) => {
    useMemorySave(v.save);
    const scene = v.make();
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
      v.c.ctx.fillStyle = VOID.indigo;
      v.c.ctx.fillRect(0, 0, 240, v.h);
      v.scene.render(v.r, 1);
    }
  });
});
