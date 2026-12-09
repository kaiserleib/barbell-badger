// The number pad, drawn by the real scene over the weight overlay it opens from: as it opens
// (the value selected), typed off the plate grid, under the bar, empty (OK disabled), in kg,
// and at both supported heights. Keys are typed through the same char events a keyboard sends.
import '../../src/art';
import type { Scene } from '../../src/engine/scene';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { VOID } from '../../src/gfx/palette';
import type { UiChar } from '../../src/input';
import type { Gear } from '../../src/lift';
import { setUnit, useMemorySave } from '../../src/meta';
import { weightSnap } from '../../src/scenes/numPad';
import { NumPadOverlay } from '../../src/scenes/NumPadOverlay';
import { WeightOverlay } from '../../src/scenes/WeightOverlay';
import { debugSave } from '../../src/ui';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const LB: Gear = { unit: 'lb', bar: 45, smallest: 2.5 };
const KG: Gear = { unit: 'kg', bar: 20, smallest: 1.25 };

function pad(value: number, gear: Gear, keys: string): NumPadOverlay {
  const s = new NumPadOverlay();
  s.enter({
    title: 'SQUAT',
    value,
    unit: gear.unit,
    min: gear.bar,
    snap: weightSnap('barbell', gear),
    onDone: () => {},
  });
  for (const k of keys) s.onUi({ kind: 'char', ch: (k === '<' ? 'back' : k) as UiChar });
  return s;
}

/** The weight overlay for the squat on a lifter's save, read when it is made. */
function under(unit: 'lb' | 'kg'): Scene {
  useMemorySave(debugSave('lifting'));
  if (unit === 'kg') setUnit('kg');
  const s = new WeightOverlay();
  s.enter({ lift: 0 });
  return s;
}

registerGallerySection('Number pad', (root, g) => {
  const screens: [string, number, () => Scene[]][] = [
    ['Opens selected', 400, () => [under('lb'), pad(265, LB, '')]],
    ['Typed 225', 400, () => [under('lb'), pad(265, LB, '225')]],
    ['137: rounds to 135', 400, () => [under('lb'), pad(265, LB, '137')]],
    ['20: under the bar', 400, () => [under('lb'), pad(265, LB, '20')]],
    ['Empty: OK disabled', 400, () => [under('lb'), pad(265, LB, '<')]],
    ['kg, 101.5', 400, () => [under('kg'), pad(120, KG, '101.5')]],
    ['Typed 225 at h 520', 520, () => [under('lb'), pad(265, LB, '225')]],
  ];
  const grid = el('div', { class: 'grid' });
  const views = screens.map(([name, h, make]) => {
    const stack = make();
    const c = pixelCanvas(240, h, Math.min(g.zoom, 2), VOID.void);
    grid.append(el('div', { class: 'card' }, el('h3', { text: name }), c.canvas));
    return { stack, c, h, r: new CanvasRenderer(c.ctx) };
  });
  // Leave a normal save behind for whichever section draws next.
  useMemorySave(debugSave('lifting'));
  root.append(
    el('p', {
      class: 'label',
      text: 'Display only. Keys are typed as a keyboard would; the overlay underneath is frozen.',
    }),
    grid,
  );
  g.animate((dt) => {
    for (const v of views) {
      for (const s of v.stack) s.update(Math.min(dt, 0.05));
      v.c.ctx.fillStyle = VOID.indigo;
      v.c.ctx.fillRect(0, 0, 240, v.h);
      for (const s of v.stack) s.render(v.r, 1);
    }
  });
});
