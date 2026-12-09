// The shared yes/no question (ConfirmOverlay) as the screens ask it, drawn by the real scene
// over an empty backdrop: the workout's FINISH?, home's DISCARD?, history's DELETE? and the
// program switch. Every screen has its own section; this one holds the pieces they share.
// Display only: nothing here takes input.
import '../../src/art';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { VOID } from '../../src/gfx/palette';
import { ConfirmOverlay, type ConfirmData } from '../../src/scenes/ConfirmOverlay';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const QUESTIONS: [string, Omit<ConfirmData, 'onYes'>][] = [
  [
    'Workout: FINISH with sets empty',
    {
      title: 'FINISH?',
      lines: ['13 SETS NOT MARKED.', 'THEY COUNT AS SKIPPED.'],
      yes: 'FINISH',
      no: 'KEEP GOING',
    },
  ],
  [
    'Home: DISCARD',
    {
      title: 'DISCARD?',
      lines: ['THE SETS YOU MARKED ARE LOST.'],
      yes: 'DISCARD',
      no: 'KEEP IT',
      danger: true,
    },
  ],
  [
    'History: DELETE',
    {
      title: 'DELETE?',
      lines: ['THIS WORKOUT LEAVES THE LOG.', 'WEIGHTS STAY WHERE THEY ARE.'],
      yes: 'DELETE',
      no: 'KEEP IT',
      danger: true,
    },
  ],
  [
    'Start weights: SWITCH',
    {
      title: 'SWITCH?',
      lines: ['THE WORKOUT IN PROGRESS', 'IS DROPPED. HISTORY STAYS.'],
      yes: 'SWITCH',
      no: 'CANCEL',
      danger: true,
    },
  ],
];

registerGallerySection('Menus', (root, g) => {
  const grid = el('div', { class: 'grid' });
  const views = QUESTIONS.map(([name, q]) => {
    const scene = new ConfirmOverlay();
    scene.enter({ ...q, onYes: () => {} });
    const c = pixelCanvas(240, 400, Math.min(g.zoom, 2), VOID.void);
    grid.append(el('div', { class: 'card' }, el('h3', { text: name }), c.canvas));
    return { scene, c, r: new CanvasRenderer(c.ctx) };
  });
  root.append(grid);
  g.animate((dt) => {
    for (const v of views) {
      v.scene.update(Math.min(dt, 0.05));
      v.c.ctx.fillStyle = VOID.indigo;
      v.c.ctx.fillRect(0, 0, 240, 400);
      v.scene.render(v.r);
    }
  });
});
