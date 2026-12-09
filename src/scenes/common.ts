// Bits every training-log screen shares: the header with its back arrow, weight labels,
// a list that scrolls by drag, and the rest clock's text.
import type { ScenePointer } from '../engine/scene';
import { CYAN, VOID, WHITE } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { fmtWeight } from '../lift';
import { BANDS_CYAN, drawBigText, drawSelectBar, type MenuItem } from '../ui';

/** Height of the header band (title and back arrow). */
export const HEADER_H = 30;

/** "185", or "BW" for a bodyweight set with nothing added. */
export function weightLabel(w: number): string {
  return w > 0 ? fmtWeight(w) : 'BW';
}

/** "185 LB", or "BODYWEIGHT". */
export function weightWithUnit(w: number, unit: string): string {
  return w > 0 ? `${fmtWeight(w)} ${unit.toUpperCase()}` : 'BODYWEIGHT';
}

/** "1:05" from seconds. */
export function clock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function backItem(): MenuItem {
  return { id: 'back', x: 2, y: 4, w: 30, h: 22 };
}

/** The title band: a dark strip, the title, and the back arrow when `back` is given. */
export function drawHeader(
  r: Renderer,
  title: string,
  back?: { focused: boolean; pressed: boolean; t: number },
): void {
  r.rect(0, 0, r.width, HEADER_H, VOID.void);
  r.rect(0, HEADER_H - 1, r.width, 1, VOID.grid);
  drawBigText(r, title, r.width / 2, 8, title.length > 12 ? 1 : 2, BANDS_CYAN);
  if (!back) return;
  const it = backItem();
  const p = back.pressed ? 1 : 0;
  if (back.focused) drawSelectBar(r, it.x, it.y + p, it.w, it.h, back.t);
  r.text('←', it.x + it.w / 2, it.y + p + 7, {
    align: 'center',
    color: back.focused ? WHITE : CYAN.light,
  });
}

/**
 * Vertical drag scrolling for a list under a fixed header. Feed it the scene's pointer
 * events first: it reports `true` once a press has become a drag, and the scene then cancels
 * the menu's press so lifting the finger doesn't tap whatever is under it.
 */
export class Scroller {
  y = 0;
  max = 0;
  private downY = 0;
  private startY = 0;
  private id = -1;
  private dragging = false;

  setContent(contentH: number, viewH: number): void {
    this.max = Math.max(0, contentH - viewH);
    this.y = Math.min(this.max, Math.max(0, this.y));
  }

  /** Returns true when the event belongs to a drag (and should not reach the menu). */
  pointer(e: ScenePointer, top: number): boolean {
    if (e.type === 'down') {
      if (e.y < top) return false;
      this.id = e.id;
      this.downY = e.y;
      this.startY = this.y;
      this.dragging = false;
      return false;
    }
    if (e.id !== this.id) return false;
    if (e.type === 'move') {
      if (!this.dragging && Math.abs(e.y - this.downY) > 6 && this.max > 0) this.dragging = true;
      if (this.dragging) {
        this.y = Math.min(this.max, Math.max(0, this.startY - (e.y - this.downY)));
        return true;
      }
      return false;
    }
    const was = this.dragging;
    this.id = -1;
    this.dragging = false;
    return was;
  }

  /** Scrolls so a row from `top` to `bottom` (content coordinates) is in a view `viewH` tall. */
  reveal(top: number, bottom: number, viewH: number): void {
    if (top < this.y) this.y = Math.max(0, top - 4);
    else if (bottom > this.y + viewH) this.y = Math.min(this.max, bottom - viewH + 4);
  }
}
