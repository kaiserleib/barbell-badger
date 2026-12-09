import '../../src/art';
import type { DebugSaveId } from '../../src/debug/flags';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { VOID } from '../../src/gfx/palette';
import { useMemorySave } from '../../src/meta';
import { HomeScene } from '../../src/scenes/HomeScene';
import { debugSave } from '../../src/ui';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

// The home screen on each crafted save, at the shortest and tallest buffer. Each scene reads
// its save once on enter and keeps the result, so the saves can be swapped one after another.
const VIEWS: readonly [DebugSaveId, number][] = [
  ['fresh', 400],
  ['all', 400],
  ['late', 400],
  ['asleep', 400],
  ['lifting', 400],
  ['all', 520],
  ['lifting', 520],
];

registerGallerySection('Home', (root, g) => {
  root.append(
    el('p', {
      class: 'label',
      text: 'HomeScene on ?save= fresh, all, late, asleep and lifting, at h 400 and 520. Display only.',
    }),
  );
  const grid = el('div', { class: 'grid' });
  const views = VIEWS.map(([save, h]) => {
    useMemorySave(debugSave(save));
    const scene = new HomeScene();
    scene.enter();
    scene.exit();
    const c = pixelCanvas(240, h, Math.min(g.zoom, 2), VOID.void);
    grid.append(el('div', { class: 'card' }, el('h3', { text: `${save} · h ${h}` }), c.canvas));
    return { scene, r: new CanvasRenderer(c.ctx) };
  });
  // Leave the gallery's save as it was found: a default one.
  useMemorySave();
  root.append(grid);
  g.animate((dt) => {
    for (const v of views) {
      v.scene.update(Math.min(dt, 0.05));
      v.scene.render(v.r);
    }
  });
});
