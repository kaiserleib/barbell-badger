import '../../src/art';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { VOID } from '../../src/gfx/palette';
import { getSave, setUnit, useMemorySave, type SaveData } from '../../src/meta';
import { SettingsOverlay } from '../../src/scenes/SettingsOverlay';
import { debugSave } from '../../src/ui';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

// The settings panel on a lifter's save, at both ends of the supported heights, in KG, and
// squeezed so the rows scroll (focus walked down to DONE). Display only.
registerGallerySection('Settings', (root, g) => {
  const lb = debugSave('all');
  useMemorySave(lb);
  setUnit('kg');
  const kg: SaveData = structuredClone(getSave()) as SaveData;
  const zoom = Math.min(g.zoom, 2);

  const card = (name: string, h: number): { r: CanvasRenderer; draw: () => void } => {
    const c = pixelCanvas(240, h, zoom, VOID.void);
    grid.append(el('div', { class: 'card' }, el('h3', { text: name }), c.canvas));
    const r = new CanvasRenderer(c.ctx);
    return {
      r,
      draw: () => {
        c.ctx.fillStyle = VOID.indigo;
        c.ctx.fillRect(0, 0, 240, h);
      },
    };
  };
  const walk = (s: SettingsOverlay, r: CanvasRenderer, downs: number): void => {
    s.render(r); // lays out
    for (let i = 0; i < downs; i++) s.onUi({ kind: 'nav', dx: 0, dy: 1 });
  };

  const grid = el('div', { class: 'grid' });
  root.append(grid);

  // KG is drawn once: the save is global, so it is swapped in only for this frame.
  const kgView = card('KG, BAR FOCUSED (h=400)', 400);
  useMemorySave(kg);
  const kgScene = new SettingsOverlay();
  walk(kgScene, kgView.r, 1);
  kgScene.update(0.016);
  kgView.draw();
  kgScene.render(kgView.r);
  useMemorySave(lb);

  const live = (
    [
      ['LB (h=400)', 400, 0],
      ['LB (h=520)', 520, 0],
      ['SCROLLED TO DONE (h=340)', 340, 11],
    ] as const
  ).map(([name, h, downs]) => {
    const v = card(name, h);
    const scene = new SettingsOverlay();
    walk(scene, v.r, downs);
    return { scene, ...v };
  });

  // The save API is app-wide and other sections swap theirs in, so put this one back first.
  let current = getSave();
  g.animate((dt) => {
    if (getSave() !== current) {
      useMemorySave(lb);
      current = getSave();
    }
    for (const v of live) {
      v.scene.update(Math.min(dt, 0.05));
      v.draw();
      v.scene.render(v.r);
    }
  });
});
