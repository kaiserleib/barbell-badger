// Brick, the coach: every pose at 1x and 3x, each frame side by side, plus an animated
// preview at 3x. Brick's sprites also appear in the Sprites section; this one is for judging
// him at the size he is drawn on the phone and at a size where the pixels can be read.
import { BRICK_SPRITES } from '../../src/art/brick.sprites';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { getCompiled } from '../../src/gfx/spriteCache';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const CELL_BG = '#283048';
const PAD = 2;
const ZOOMS = [1, 3] as const;

registerGallerySection(
  'Brick',
  (root, g) => {
    const grid = el('div', { class: 'grid' });
    root.append(
      el('p', {
        class: 'label',
        text: 'The coach in every pose: frames at 1x and 3x, and the animation at 3x.',
      }),
      grid,
    );
    for (const id of BRICK_SPRITES) {
      const c = getCompiled(id);
      if (!c) continue;
      const card = el('div', { class: 'card' });
      card.append(el('h3', { text: `${id}  ${c.w}×${c.h}  ${c.frames}f` }));
      for (const zoom of ZOOMS) {
        const { canvas, ctx } = pixelCanvas(c.frames * (c.w + PAD) - PAD, c.h, zoom);
        const r = new CanvasRenderer(ctx);
        for (let i = 0; i < c.frames; i++) {
          const x = i * (c.w + PAD);
          r.rect(x, 0, c.w, c.h, CELL_BG);
          r.sprite(id, x + c.ox, c.oy, { frame: i });
        }
        canvas.title = id;
        card.append(
          el('div', { class: 'row' }, canvas, el('span', { class: 'label', text: `${zoom}x` })),
        );
      }
      const { canvas: anim, ctx } = pixelCanvas(c.w, c.h, 3);
      const ar = new CanvasRenderer(ctx);
      g.animate((_dt, t) => {
        ar.rect(0, 0, c.w, c.h, CELL_BG);
        ar.sprite(id, c.ox, c.oy, { frame: Math.floor(t * 2.5) });
      });
      card.append(el('div', { class: 'row' }, anim, el('span', { class: 'label', text: 'anim' })));
      grid.append(card);
    }
  },
  12,
);
