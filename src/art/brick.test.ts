import { describe, expect, it } from 'vitest';
import { isSnesColor } from '../gfx/palette';
import { getSpriteEntry, hasSprite } from '../gfx/sprite';
import { BADGER, BRICK_PALETTE, BRICK_SPRITES, SWEATBAND } from './brick.sprites';

const SIZES: Readonly<Record<(typeof BRICK_SPRITES)[number], [number, number, number]>> = {
  brick_idle: [36, 36, 2],
  brick_blink: [36, 36, 1],
  brick_talk: [36, 36, 2],
  brick_flex: [36, 36, 2],
  brick_smug: [36, 36, 1],
  brick_sleep: [36, 36, 2],
  brick_face: [24, 24, 1],
};

describe('Brick sprites', () => {
  it('registers every pose', () => {
    for (const id of BRICK_SPRITES) expect(hasSprite(id), id).toBe(true);
  });

  it('has the expected sizes, frame counts and bottom anchor', () => {
    for (const id of BRICK_SPRITES) {
      const e = getSpriteEntry(id);
      const [w, h, frames] = SIZES[id];
      expect(e, id).toBeDefined();
      expect([e?.w, e?.h, e?.frameCount], id).toEqual([w, h, frames]);
      expect(e?.anchor, id).toBe('bottom');
    }
  });

  it('uses only SNES colors', () => {
    for (const c of [
      ...Object.values(BRICK_PALETTE),
      ...Object.values(BADGER),
      ...Object.values(SWEATBAND),
    ]) {
      expect(isSnesColor(c), c).toBe(true);
    }
  });

  it('keeps the feet on the same rows in every standing pose', () => {
    const lastRow = (id: string, f: number): number => {
      const e = getSpriteEntry(id);
      if (e?.kind !== 'grid') throw new Error(id);
      const b = e.pixels[f]!;
      for (let y = b.h - 1; y >= 0; y--) {
        for (let x = 0; x < b.w; x++) if (b.data[(y * b.w + x) * 4 + 3]) return y;
      }
      return -1;
    };
    const base = lastRow('brick_idle', 0);
    expect(base).toBe(35);
    for (const id of ['brick_idle', 'brick_blink', 'brick_talk', 'brick_flex', 'brick_smug']) {
      const e = getSpriteEntry(id)!;
      for (let f = 0; f < e.frameCount; f++) expect(lastRow(id, f), `${id} f${f}`).toBe(base);
    }
  });
});
