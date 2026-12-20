// The weight overlay over a workout in progress, drawn by the real scene from crafted saves:
// a straight 5×5 in pounds and in kilograms, an Angry Bovine ramp, and a 4-week wave training max. Each
// overlay reads the save when it opens, so the save is switched between them.
import '../../src/art';
import type { Scene } from '../../src/engine/scene';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { VOID } from '../../src/gfx/palette';
import { chooseProgram, openWorkout, setUnit, useMemorySave } from '../../src/meta';
import { WeightOverlay } from '../../src/scenes/WeightOverlay';
import { debugSave } from '../../src/ui';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

function overlay(lift: number): Scene {
  const s = new WeightOverlay();
  s.enter({ lift });
  return s;
}

function onProgram(id: string, weights: Record<string, number>): void {
  useMemorySave(debugSave('all'));
  chooseProgram(id, weights);
  openWorkout();
}

registerGallerySection('Weight overlay', (root, g) => {
  const screens: [string, number, () => Scene][] = [
    [
      '5×5 squat, lb',
      400,
      () => {
        useMemorySave(debugSave('lifting'));
        return overlay(0);
      },
    ],
    [
      '5×5 squat, kg',
      400,
      () => {
        useMemorySave(debugSave('lifting'));
        setUnit('kg');
        return overlay(0);
      },
    ],
    [
      'Angry Bovine heavy day, top set',
      400,
      () => {
        onProgram('madcow', { squat: 225, bench: 185, row: 155 });
        return overlay(0);
      },
    ],
    [
      '4-Week Wave training max',
      400,
      () => {
        onProgram('531bbb', { ohp: 105 });
        return overlay(0);
      },
    ],
    [
      '5×5 squat at h 520',
      520,
      () => {
        useMemorySave(debugSave('lifting'));
        return overlay(0);
      },
    ],
  ];
  const grid = el('div', { class: 'grid' });
  const views = screens.map(([name, h, make]) => {
    const scene = make();
    const c = pixelCanvas(240, h, Math.min(g.zoom, 2), VOID.void);
    grid.append(el('div', { class: 'card' }, el('h3', { text: name }), c.canvas));
    return { scene, c, h, r: new CanvasRenderer(c.ctx) };
  });
  // Leave a normal save behind for whichever section draws next.
  useMemorySave(debugSave('lifting'));
  root.append(
    el('p', {
      class: 'label',
      text: 'Display only. Each overlay reads its workout when it opens.',
    }),
    grid,
  );
  g.animate((dt) => {
    for (const v of views) {
      v.scene.update(Math.min(dt, 0.05));
      v.c.ctx.fillStyle = VOID.indigo;
      v.c.ctx.fillRect(0, 0, 240, v.h);
      v.scene.render(v.r, 1);
    }
  });
});
