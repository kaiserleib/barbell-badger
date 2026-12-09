// Brick on screen: his sprite (idle with blinks, talking while a line types, a pose held for a
// moment), and his speech bubble. Owned by a scene and run on its clock; nothing here writes
// the save.
import type { BrickMood } from '../content/brick';
import { PINK, VOID, WHITE, YELLOW } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { drawSpriteScaled } from '../ui';
import { lineFor, type LineVars } from './lines';

/** Characters typed per second. */
export const TYPE_RATE = 40;
/** The bubble's row pitch and text inset. */
export const BUBBLE_ROW_H = 10;
export const BUBBLE_PAD_X = 6;
const GLYPH_H = 8;
const TAIL = 4;

export type BrickPose = 'idle' | 'flex' | 'smug' | 'sleep';

const POSE_SPRITE: Readonly<Record<BrickPose, string>> = {
  idle: 'brick_idle',
  flex: 'brick_flex',
  smug: 'brick_smug',
  sleep: 'brick_sleep',
};

/** Characters in wrapped rows. */
export function rowsLength(rows: readonly string[]): number {
  let n = 0;
  for (const r of rows) n += r.length;
  return n;
}

/** Characters showing `elapsed` seconds after a line of `chars` began typing. */
export function typedChars(chars: number, elapsed: number): number {
  if (elapsed <= 0) return 0;
  return Math.min(chars, Math.floor(elapsed * TYPE_RATE + 1e-6));
}

export class Brick {
  /** The pose he rests in on this screen. */
  base: BrickPose = 'idle';
  rows: readonly string[] = [];
  private t = 0;
  private lineStart = 0;
  private pose: BrickPose | null = null;
  private poseUntil = 0;
  private blinkAt = 2;
  private blinkUntil = 0;

  /** Says a line for `mood`, optionally striking `pose` for `poseFor` seconds. */
  say(mood: BrickMood, vars: LineVars = {}, pose?: BrickPose, poseFor = 2.5): void {
    this.sayRows(lineFor(mood, vars), pose, poseFor);
  }

  /** Says exact rows (already wrapped). */
  sayRows(rows: readonly string[], pose?: BrickPose, poseFor = 2.5): void {
    this.rows = rows;
    this.lineStart = this.t;
    if (pose) {
      this.pose = pose;
      this.poseUntil = this.t + poseFor;
    }
  }

  /** Shows the whole line at once (store screenshots, reduced motion). */
  finishTyping(): void {
    this.lineStart = this.t - rowsLength(this.rows) / TYPE_RATE - 1;
  }

  get typing(): boolean {
    return typedChars(rowsLength(this.rows), this.t - this.lineStart) < rowsLength(this.rows);
  }

  update(dt: number): void {
    this.t += dt;
    if (this.pose && this.t >= this.poseUntil) this.pose = null;
    if (this.t >= this.blinkAt) {
      this.blinkUntil = this.t + 0.12;
      this.blinkAt = this.t + 2 + ((this.t * 7.13) % 3);
    }
  }

  /** The sprite and frame for now. */
  sprite(): { id: string; frame: number } {
    const pose = this.pose ?? this.base;
    if (pose !== 'idle') return { id: POSE_SPRITE[pose], frame: Math.floor(this.t * 2.5) };
    if (this.typing) return { id: 'brick_talk', frame: Math.floor(this.t * 10) };
    if (this.t < this.blinkUntil) return { id: 'brick_blink', frame: 0 };
    return { id: 'brick_idle', frame: Math.floor(this.t * 1.5) };
  }

  /** Draws him with his feet on (x, y), scaled. */
  draw(r: Renderer, x: number, y: number, scale = 2): void {
    const s = this.sprite();
    drawSpriteScaled(r, s.id, x, y, scale, s.frame);
  }

  /**
   * The bubble at (x, y, w, h), its tail pointing at him: `side` 'left' puts the tail on the
   * left edge, `tailY` px below the top. Dimmed when he's asleep.
   */
  drawBubble(
    r: Renderer,
    x: number,
    y: number,
    w: number,
    h: number,
    side: 'left' | 'bottom' = 'left',
    tail = 14,
  ): void {
    if (this.rows.length === 0) return;
    const asleep = (this.pose ?? this.base) === 'sleep';
    const border = asleep ? VOID.haze : YELLOW.base;
    const fill = VOID.indigo;
    r.rect(x + 1, y, w - 2, h, border);
    r.rect(x, y + 1, w, h - 2, border);
    r.rect(x + 1, y + 1, w - 2, h - 2, fill);
    if (side === 'left') {
      const ty = y + tail;
      for (let i = 1; i <= TAIL; i++) r.rect(x - i, ty - (TAIL - i), 1, (TAIL - i) * 2 + 1, border);
      for (let i = 0; i < TAIL - 1; i++)
        r.rect(x - i, ty - (TAIL - 2 - i), 1, (TAIL - 2 - i) * 2 + 1, fill);
    } else {
      const tx = x + tail;
      for (let i = 1; i <= TAIL; i++)
        r.rect(tx - (TAIL - i), y + h - 1 + i, (TAIL - i) * 2 + 1, 1, border);
      for (let i = 0; i < TAIL - 1; i++)
        r.rect(tx - (TAIL - 2 - i), y + h - 1 + i, (TAIL - 2 - i) * 2 + 1, 1, fill);
    }
    const block = (this.rows.length - 1) * BUBBLE_ROW_H + GLYPH_H;
    const top = y + ((h - block) >> 1);
    let left = typedChars(rowsLength(this.rows), this.t - this.lineStart);
    const color = asleep ? PINK.light : WHITE;
    for (let i = 0; i < this.rows.length && left > 0; i++) {
      const row = this.rows[i] ?? '';
      r.text(
        left >= row.length ? row : row.slice(0, left),
        x + BUBBLE_PAD_X,
        top + i * BUBBLE_ROW_H,
        {
          color,
        },
      );
      left -= row.length;
    }
  }
}
