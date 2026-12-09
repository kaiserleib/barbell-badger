// The custom routine editor, drawn by the real scenes: the default routine for a new user,
// a long three-day routine that scrolls (at both heights), the lift picker and the slot
// editor on a rep range. Display only: nothing here takes input.
import '../../src/art';
import type { Scene } from '../../src/engine/scene';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { VOID } from '../../src/gfx/palette';
import { newSlot, type CustomProgram } from '../../src/lift';
import { createDefaultSave, getSave, useMemorySave, type SaveData } from '../../src/meta';
import { CustomScene } from '../../src/scenes/CustomScene';
import { LiftPickerOverlay } from '../../src/scenes/LiftPickerOverlay';
import { SlotOverlay } from '../../src/scenes/SlotOverlay';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

function longRoutine(): SaveData {
  const day = (name: string, lifts: string[]) => ({ name, slots: lifts.map((l) => newSlot(l)) });
  const c: CustomProgram = {
    perWeek: 3,
    days: [
      day('DAY A', ['squat', 'bench', 'row', 'curl', 'db_lateral']),
      day('DAY B', ['deadlift', 'ohp', 'pullup', 'leg_press', 'dip']),
      day('DAY C', ['front_squat', 'incline', 'db_row']),
    ],
  };
  const s = createDefaultSave();
  s.progress = { ...s.progress, custom: c };
  return s;
}

interface View {
  name: string;
  save: SaveData;
  h: number;
  make: () => Scene;
}

registerGallerySection('Custom routine', (root, g) => {
  const fresh = createDefaultSave();
  const long = longRoutine();
  const editor = () => {
    const s = new CustomScene();
    s.enter();
    return s;
  };
  const views: View[] = [
    { name: 'default routine (fresh)', save: fresh, h: 400, make: editor },
    { name: 'three days, h=400 (scrolls)', save: long, h: 400, make: editor },
    { name: 'three days, h=520', save: long, h: 520, make: editor },
    {
      name: 'lift picker',
      save: fresh,
      h: 400,
      make: () => {
        const o = new LiftPickerOverlay();
        o.enter({ onPick: () => {} });
        return o;
      },
    },
    {
      name: 'slot: DB ROW 3×8-12',
      save: fresh,
      h: 400,
      make: () => {
        const o = new SlotOverlay();
        o.enter({
          slot: { lift: 'db_row', sets: 3, min: 8, max: 12, inc: 5 },
          onSave: () => {},
          onRemove: () => {},
        });
        return o;
      },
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
