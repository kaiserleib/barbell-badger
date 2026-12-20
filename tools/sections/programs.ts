import '../../src/art';
import type { Scene } from '../../src/engine/scene';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { VOID } from '../../src/gfx/palette';
import { useMemorySave } from '../../src/meta';
import { ProgramScene } from '../../src/scenes/ProgramScene';
import { StartWeightsScene } from '../../src/scenes/StartWeightsScene';
import type { DebugSaveId } from '../../src/debug/flags';
import { debugSave } from '../../src/ui';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

interface Shot {
  name: string;
  save: DebugSaveId;
  h: number;
  make: () => Scene;
  data?: unknown;
}

// The program list and start weights, each drawn by the real scene from a crafted save.
// Each scene reads the save as it enters and lays out on its first frame, so the save is
// swapped in just before that.
registerGallerySection('Programs', (root, g) => {
  const shots: Shot[] = [
    { name: 'Program · all (5×5 current)', save: 'all', h: 400, make: () => new ProgramScene() },
    { name: 'Program · fresh · h520', save: 'fresh', h: 520, make: () => new ProgramScene() },
    {
      name: 'Start weights · fresh · the 4-week wave',
      save: 'fresh',
      h: 400,
      make: () => new StartWeightsScene(),
      data: { program: '531' },
    },
    {
      name: 'Start weights · fresh · Angry Bovine',
      save: 'fresh',
      h: 400,
      make: () => new StartWeightsScene(),
      data: { program: 'madcow' },
    },
    {
      name: 'Change weights · all · 5×5',
      save: 'all',
      h: 400,
      make: () => new StartWeightsScene(),
      data: { program: '5x5' },
    },
    {
      name: 'Start weights · fresh · custom · h520',
      save: 'fresh',
      h: 520,
      make: () => new StartWeightsScene(),
      data: { program: 'custom' },
    },
  ];
  const grid = el('div', { class: 'grid' });
  const views = shots.map((s) => {
    const c = pixelCanvas(240, s.h, Math.min(g.zoom, 2), VOID.void);
    grid.append(el('div', { class: 'card' }, el('h3', { text: s.name }), c.canvas));
    const r = new CanvasRenderer(c.ctx);
    useMemorySave(debugSave(s.save));
    const scene = s.make();
    scene.enter(s.data);
    scene.render(r, 1);
    return { scene, c, r, h: s.h };
  });
  root.append(grid);
  g.animate((dt) => {
    for (const v of views) {
      v.scene.update(Math.min(dt, 0.05));
      v.c.ctx.fillStyle = VOID.indigo;
      v.c.ctx.fillRect(0, 0, 240, v.h);
      v.scene.render(v.r, 1);
    }
  });
});
