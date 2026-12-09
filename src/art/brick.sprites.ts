// Brick: the coach, a stocky badger in a red sweatband, standing and facing the viewer
// (docs/brief.md → "Brick, the coach"). Every pose is the same figure painted from shapes
// (ellipses and capsules) with only the head, eyes, mouth and arms moved, so the body and
// feet hold still when poses swap. The canvas is 36×36 with the feet on the bottom rows,
// anchored at the bottom. `brick_face` is the head alone, cropped to 24×24, for the icon.
import { snes, type ColorRamp } from '../gfx/palette';
import { defineSprite } from '../gfx/sprite';

/** Badger fur, outline → hot. */
export const BADGER: ColorRamp = Object.freeze({
  outline: snes('#181820'),
  dark: snes('#484850'),
  base: snes('#787880'),
  light: snes('#a8a8b0'),
  hot: snes('#d0d0d8'),
});

/** The sweatband. */
export const SWEATBAND: ColorRamp = Object.freeze({
  outline: snes('#500810'),
  dark: snes('#a01820'),
  base: snes('#e03030'),
  light: snes('#f87868'),
  hot: snes('#f8c8c0'),
});

/** The face stripes, the face's white and the eyes. */
export const BRICK_FUR = Object.freeze({
  black: snes('#282830'),
  white: snes('#f8f8f8'),
  ink: snes('#100818'),
  tongue: snes('#f87898'),
});

export const BRICK_PALETTE: Readonly<Record<string, string>> = Object.freeze({
  o: BADGER.outline,
  d: BADGER.dark,
  b: BADGER.base,
  l: BADGER.light,
  h: BADGER.hot,
  k: BRICK_FUR.black,
  w: BRICK_FUR.white,
  i: BRICK_FUR.ink,
  t: BRICK_FUR.tongue,
  X: SWEATBAND.outline,
  r: SWEATBAND.dark,
  R: SWEATBAND.base,
  P: SWEATBAND.light,
  Y: SWEATBAND.hot,
});

const SIZE = 36;
const CX = 18;

type Inside = (x: number, y: number) => boolean;
type Shade = (x: number, y: number) => string;

function ell(cx: number, cy: number, rx: number, ry: number): Inside {
  return (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
}

function segDist(x: number, y: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / len));
  return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
}

function capsule(x1: number, y1: number, x2: number, y2: number, r: number): Inside {
  return (x, y) => segDist(x, y, x1, y1, x2, y2) <= r;
}

function any(...shapes: Inside[]): Inside {
  return (x, y) => shapes.some((s) => s(x, y));
}

/** Light from the top-left: `ramp` runs brightest to darkest across the shape's box. */
function lit(cx: number, cy: number, rx: number, ry: number, ramp: string, cuts: number[]): Shade {
  return (x, y) => {
    const t = ((x - cx) / rx + (y - cy) / ry) / 2;
    let i = 0;
    while (i < cuts.length && t > (cuts[i] as number)) i++;
    return ramp[Math.min(i, ramp.length - 1)] as string;
  };
}

class Painter {
  private readonly cells: string[];

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.cells = new Array<string>(w * h).fill('.');
  }

  /** Fills a shape, with a 1 px outline around it that later parts paint over. */
  part(inside: Inside, shade: Shade, outline: string | null): void {
    const { w, h, cells } = this;
    const hit = new Uint8Array(w * h);
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        if (inside(px + 0.5, py + 0.5)) hit[py * w + px] = 1;
      }
    }
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const at = py * w + px;
        if (hit[at]) {
          cells[at] = shade(px + 0.5, py + 0.5);
        } else if (
          outline &&
          ((px > 0 && hit[at - 1]) ||
            (px < w - 1 && hit[at + 1]) ||
            (py > 0 && hit[at - w]) ||
            (py < h - 1 && hit[at + w]))
        ) {
          cells[at] = outline;
        }
      }
    }
  }

  /** Stamps a small pixel map with its top-left at (x, y). `.` keeps what is under it. */
  stamp(x: number, y: number, rows: readonly string[]): void {
    const { w, h, cells } = this;
    rows.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) {
        const ch = row[rx] as string;
        const px = x + rx;
        const py = y + ry;
        if (ch === '.' || px < 0 || px >= w || py < 0 || py >= h) continue;
        cells[py * w + px] = ch;
      }
    });
  }

  /** The rows of the box (x, y, w, h) as a grid literal. */
  grid(x = 0, y = 0, w = this.w, h = this.h): string {
    const rows: string[] = [];
    for (let ry = y; ry < y + h; ry++) {
      let r = '';
      for (let rx = x; rx < x + w; rx++) r += this.cells[ry * this.w + rx] ?? '.';
      rows.push(r);
    }
    return rows.join('\n');
  }
}

type Eye = 'open' | 'shut' | 'smug' | 'wide' | 'sleep';
type Mouth = 'closed' | 'open' | 'grin' | 'smirk' | 'slack';
type Arms = 'down' | 'flex' | 'crossed' | 'rest';

interface Pose {
  /** Head and shoulders offset, px (breathing). */
  by: number;
  /** Head offset on top of `by`, px. Keep it whole so the face stays symmetric. */
  hx: number;
  hy: number;
  eye: Eye;
  mouth: Mouth;
  arms: Arms;
  /** Sitting: the body drops and the feet point at the viewer. */
  sit: boolean;
  /** 0 none, 1 a small z by the ear, 2 a big Z drifted up and out. */
  z: 0 | 1 | 2;
  /** Paint the body. Off for the icon. */
  body: boolean;
}

const REST: Pose = {
  by: 0,
  hx: 0,
  hy: 0,
  eye: 'open',
  mouth: 'closed',
  arms: 'down',
  sit: false,
  z: 0,
  body: true,
};

// Each eye is a 2×2 patch, the viewer's left eye; the right eye is its mirror. The stripe
// over the eyes is black, so an open eye is a white glint with the pupil low and inward.
const EYES: Readonly<Record<Eye, readonly string[]>> = {
  open: ['ww', 'wi'],
  wide: ['ww', 'ww'],
  shut: ['kk', 'hh'],
  sleep: ['kk', 'll'],
  smug: ['ll', 'wi'],
};

// Mouths under the nose, centered on the face's middle (4 px wide unless noted).
const MOUTHS: Readonly<Record<Mouth, { dx: number; rows: readonly string[] }>> = {
  closed: { dx: 0, rows: ['d..d', '.dd.'] },
  open: { dx: 0, rows: ['oooo', 'otto', '.oo.'] },
  grin: { dx: -1, rows: ['o....o', 'owwwwo', '.oooo.'] },
  smirk: { dx: 0, rows: ['...d', 'ddd.'] },
  slack: { dx: 0, rows: ['....', '.dd.'] },
};

function mirror(rows: readonly string[]): string[] {
  return rows.map((r) => r.split('').reverse().join(''));
}

/** A letter in `w` with a 1 px outline ring added around it. */
function glyph(rows: readonly string[]): string[] {
  const h = rows.length + 2;
  const w = Math.max(...rows.map((r) => r.length)) + 2;
  const at = (x: number, y: number) => rows[y - 1]?.[x - 1] === 'w';
  const out: string[] = [];
  for (let y = 0; y < h; y++) {
    let r = '';
    for (let x = 0; x < w; x++) {
      if (at(x, y)) r += 'w';
      else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) r += 'o';
      else r += '.';
    }
    out.push(r);
  }
  return out;
}

const Z_SMALL = glyph(['www', '.w.', 'www']);
const Z_BIG = glyph(['wwww', '..w.', '.w..', 'wwww']);

const LIMB = 'dkk';
const LIMB_CUTS = [-0.45, 0.25];

function paintBrick(pose: Pose, w = SIZE, h = SIZE): Painter {
  const p = new Painter(w, h);
  const sit = pose.sit ? 3 : 0;
  const by = pose.by + sit;
  const hx = pose.hx;
  const hy = pose.hy + by;
  const cx = CX;
  const limb = (ax: number, ay: number) => lit(ax, ay, 4, 4, LIMB, LIMB_CUTS);

  if (pose.body) {
    // Legs: short, black, planted; sitting, the feet point at the viewer.
    for (const s of [-1, 1]) {
      if (pose.sit) {
        p.part(ell(cx + s * 6.5, 33, 3.3, 2.1), limb(cx + s * 6.5, 32), 'o');
      } else {
        p.part(capsule(cx + s * 4.5, 30, cx + s * 4.7, 33.2, 2.1), limb(cx + s * 4.5, 31), 'o');
      }
    }

    // Torso: broad shoulders over a round belly. Breathing lifts the shoulders only.
    const shoulders = ell(cx, 23 + by, 10, 4.6);
    const belly = ell(cx, 28 + sit * 0.5, 8.6, 5.2 - sit * 0.5);
    p.part(any(shoulders, belly), lit(cx, 25 + by, 10, 7, 'lbbd', [-0.6, 0.2, 0.6]), 'o');
    // A paler belly.
    p.part(ell(cx + 0.5, 28.5 + sit * 0.5, 4.6, 3.4), lit(cx, 27, 5, 4, 'hl', [0.2]), null);

    // Arms.
    const sy = 22.5 + by;
    if (pose.arms === 'down') {
      for (const s of [-1, 1]) {
        p.part(capsule(cx + s * 9.4, sy, cx + s * 10.4, 29.5, 1.8), limb(cx + s * 9.5, 24), 'o');
      }
    } else if (pose.arms === 'rest') {
      for (const s of [-1, 1]) {
        p.part(capsule(cx + s * 9.2, sy, cx + s * 7.6, 30.5, 1.7), limb(cx + s * 9, 25), 'o');
      }
    } else if (pose.arms === 'crossed') {
      // Upper arms at the sides, forearms folded across the chest, one bar over the other.
      for (const s of [-1, 1]) {
        p.part(capsule(cx + s * 9.2, sy - 0.5, cx + s * 9.6, 26.5, 1.8), limb(cx + s * 9, 24), 'o');
      }
      const fore = (y0: number) => lit(cx, y0, 30, 1, 'dk', [0.05]);
      p.part(capsule(cx - 9.4, 23.6 + by, cx + 7.6, 23.6 + by, 1), fore(23.6 + by), 'o');
      p.part(capsule(cx + 9.4, 26.6 + by, cx - 7.6, 26.6 + by, 1), fore(26.6 + by), 'o');
    } else {
      // Double biceps: upper arms out level, forearms up, fists by the ears.
      for (const s of [-1, 1]) {
        const ex = cx + s * 14;
        const ey = 20.5 + by;
        p.part(capsule(cx + s * 9, sy - 1, ex, ey, 1.8), limb(ex - 3, ey - 1), 'o');
        p.part(ell(cx + s * 11.6, 19.4 + by, 2.3, 1.8), limb(cx + s * 11.6, 19 + by), 'o');
        p.part(capsule(ex, ey, cx + s * 13.8, 14.5 + by, 1.7), limb(ex, 16 + by), 'o');
        p.part(
          ell(cx + s * 13.8, 12.6 + by, 2, 1.8),
          lit(cx + s * 13.4, 12 + by, 2, 2, 'ldk', [-0.3, 0.4]),
          'o',
        );
      }
    }
  }

  // Ears: small, round, black with a pale rim.
  const hcx = cx + hx;
  for (const s of [-1, 1]) {
    const ex = hcx + s * 6.8;
    const ey = 5 + hy;
    p.part(ell(ex, ey, 2.3, 2.2), (x, y) => (Math.hypot(x - ex, y - ey) > 1.3 ? 'h' : 'k'), 'o');
  }

  // Head: a broad crown over a snout that narrows to the nose, white with a black stripe
  // from each ear down over the eye to the nose.
  const head = any(ell(hcx, 11.4, 8.4, 7.4), ell(hcx, 15.5, 4.6, 3.8));
  const stripe = (x: number, y: number): boolean =>
    segDist(x, y, hcx - 2.6, 13.3 + hy, hcx - 4.8, 3.5 + hy) <= 2 ||
    segDist(x, y, hcx + 2.6, 13.3 + hy, hcx + 4.8, 3.5 + hy) <= 2;
  p.part(
    (x, y) => head(x, y - hy),
    (x, y) => {
      const t = (x - hcx) / 8.4 + (y - 11.4 - hy) / 7.4;
      if (stripe(x, y)) return t < -0.9 ? 'd' : 'k';
      return t < -0.5 ? 'w' : t < 0.55 ? 'h' : 'l';
    },
    'o',
  );

  // Sweatband across the brow, a touch wider than the head, knotted on the viewer's right.
  const brow = ell(hcx, 11.4 + hy, 9.2, 8.2);
  p.part(
    (x, y) => y >= 7 + hy && y < 9 + hy && brow(x, y),
    (x, y) =>
      y < 8 + hy ? (x < hcx - 1 ? 'Y' : 'P') : x < hcx - 5 ? 'P' : x > hcx + 5 ? 'r' : 'R',
    'X',
  );
  p.part(
    any(
      capsule(hcx + 9, 8.6 + hy, hcx + 11.2, 11 + hy, 0.7),
      capsule(hcx + 9, 8.2 + hy, hcx + 11.4, 7.6 + hy, 0.6),
    ),
    (_x, y) => (y < 8.5 + hy ? 'R' : 'r'),
    'X',
  );

  // Eyes in the stripes.
  const ey = 11 + hy;
  p.stamp(hcx - 4, ey, EYES[pose.eye]);
  p.stamp(hcx + 2, ey, mirror(EYES[pose.eye]));
  if (pose.eye === 'smug') {
    // Brows pulled down toward the middle, over the heavy lids.
    p.stamp(hcx - 5, ey - 1, ['l..', '.ll']);
    p.stamp(hcx + 2, ey - 1, mirror(['l..', '.ll']));
  }

  // Nose and mouth.
  p.stamp(hcx - 2, 14 + hy, ['iiii', '.ii.']);
  const m = MOUTHS[pose.mouth];
  p.stamp(hcx - 2 + m.dx, 16 + hy, m.rows);

  if (pose.z === 1) p.stamp(hcx + 12, 10 + hy, Z_SMALL);
  else if (pose.z === 2) p.stamp(hcx + 11, 1 + hy - sit, Z_BIG);
  return p;
}

function frames(poses: readonly Partial<Pose>[]): string[] {
  return poses.map((pose) => paintBrick({ ...REST, ...pose }).grid());
}

function define(id: string, poses: readonly Partial<Pose>[]): void {
  defineSprite(id, { palette: BRICK_PALETTE, anchor: 'bottom', frames: frames(poses) });
}

define('brick_idle', [{}, { by: -1 }]);
define('brick_blink', [{ eye: 'shut' }]);
define('brick_talk', [{}, { mouth: 'open' }]);
define('brick_flex', [
  { arms: 'flex', eye: 'wide', mouth: 'grin' },
  { arms: 'flex', eye: 'wide', mouth: 'grin', by: -1 },
]);
define('brick_smug', [{ arms: 'crossed', eye: 'smug', mouth: 'smirk', hx: 1 }]);
define('brick_sleep', [
  { sit: true, arms: 'rest', eye: 'sleep', mouth: 'slack', hy: 1, z: 1 },
  { sit: true, arms: 'rest', eye: 'sleep', mouth: 'slack', hy: 1, by: 1, z: 2 },
]);

// The icon: the head alone, painted lower in a tall canvas and cropped to 24×24.
const FACE = 24;
defineSprite('brick_face', {
  palette: BRICK_PALETTE,
  anchor: 'bottom',
  frames: [paintBrick({ ...REST, body: false, hy: 1 }).grid(7, 0, FACE, FACE)],
});

/** Every Brick sprite id, for tests and the gallery. */
export const BRICK_SPRITES = [
  'brick_idle',
  'brick_blink',
  'brick_talk',
  'brick_flex',
  'brick_smug',
  'brick_sleep',
  'brick_face',
] as const;
