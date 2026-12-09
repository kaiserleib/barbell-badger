import type { ScenePointer } from '../engine/scene';
import { measure } from '../gfx/font';
import { MINT, PINK, VOID, WHITE } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import type { LogEntry } from '../lift';
import { liftName } from '../lift';
import { getSave } from '../meta';
import { DIM, drawSelectBar, GOLD, hitTest, ITEM, MenuScene, sfx, type MenuItem } from '../ui';
import { backItem, drawHeader, HEADER_H, Scroller } from './common';
import { flow } from './flow';
import { setsOutcome, type SetsOutcome } from './resultsModel';

const ROW_H = 30;
const ROW_GAP = 4;
const TOP = HEADER_H + 6;
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
/** Width of the lifts line inside a row, small font. */
const LIFTS_W = 200;

/** "DEC 9" in local time. */
export function shortDate(at: number): string {
  const d = new Date(at);
  return `${MONTHS[d.getMonth()] ?? ''} ${d.getDate()}`;
}

/** Whether every set of an entry made its reps, some sets came up short, or some were skipped. */
export function entryVerdict(e: LogEntry): SetsOutcome {
  return setsOutcome(e);
}

/** The row's mark for each verdict: made, short, skipped. */
export const VERDICT_MARK: Readonly<Record<SetsOutcome, { mark: string; color: string }>> = {
  made: { mark: '+', color: MINT.base },
  missed: { mark: '×', color: PINK.light },
  partial: { mark: '-', color: DIM },
};

/**
 * The lifts of an entry on one line `maxW` px wide (small font): "SQUAT, BENCH PRESS, BARBELL
 * ROW", or as many names as fit and a count of the rest: "SQUAT, BENCH PRESS +6".
 */
export function entryLifts(e: LogEntry, maxW = LIFTS_W): string {
  const names = e.lifts.map((l) => liftName(l.lift));
  const all = names.join(', ');
  if (measure(all, 'small') <= maxW) return all;
  for (let n = names.length - 1; n >= 1; n--) {
    const s = `${names.slice(0, n).join(', ')} +${names.length - n}`;
    if (measure(s, 'small') <= maxW) return s;
  }
  return `${names.length} LIFTS`;
}

/** The training log, newest first. Tap a workout to see its sets. */
export class HistoryScene extends MenuScene {
  private readonly scroll = new Scroller();
  private entries: LogEntry[] = [];
  private byId = new Map<string, LogEntry>();
  /** Content-space top of each row, by item id. */
  private rowTop = new Map<string, number>();
  private leaving = false;

  override enter(): void {
    this.read();
  }

  private read(): void {
    this.entries = [...getSave().progress.history].reverse();
    this.byId = new Map(this.entries.map((e) => [`e${e.at}`, e]));
  }

  protected layout(w: number, h: number): void {
    this.read();
    this.rowTop.clear();
    const items: MenuItem[] = [backItem()];
    this.entries.forEach((e, i) => {
      const id = `e${e.at}`;
      const top = i * (ROW_H + ROW_GAP);
      this.rowTop.set(id, top);
      items.push(this.button(id, 8, TOP + top, w - 16, ROW_H));
    });
    const contentH = this.entries.length * (ROW_H + ROW_GAP) + 8;
    this.scroll.setContent(contentH, h - TOP);
    this.menu.setItems(items, this.menu.focused?.id ?? items[1]?.id ?? 'back');
    this.place();
  }

  /** Moves the row items to where the scroll puts them. */
  private place(): void {
    for (const it of this.menu.items) {
      const top = this.rowTop.get(it.id);
      if (top !== undefined) it.y = TOP + top - Math.round(this.scroll.y);
    }
  }

  override onPointer(e: ScenePointer): void {
    if (e.type === 'down' && e.y < TOP) {
      // Only the back arrow lives up here; rows scrolled under the header can't be tapped.
      const hit = this.menu.items[hitTest(this.menu.items, e.x, e.y)];
      if (hit?.id !== 'back') return;
      super.onPointer(e);
      return;
    }
    if (this.scroll.pointer(e, TOP)) {
      this.menu.pointer({ ...e, type: 'cancel' });
      this.place();
      return;
    }
    super.onPointer(e);
  }

  protected override nav(dx: number, dy: number): void {
    super.nav(dx, dy);
    const it = this.menu.focused;
    const top = it ? this.rowTop.get(it.id) : undefined;
    if (top === undefined) return;
    this.scroll.reveal(top, top + ROW_H, this.height - TOP);
    this.place();
  }

  protected activate(it: MenuItem): void {
    if (this.leaving) return;
    if (it.id === 'back') {
      this.back();
      return;
    }
    const e = this.byId.get(it.id);
    if (!e) return;
    sfx('ui_confirm');
    this.later(() => flow.entry({ at: e.at }));
  }

  protected override back(): void {
    if (this.leaving) return;
    sfx('ui_back');
    this.leaving = true;
    this.later(() => flow.home());
  }

  override update(dt: number): void {
    // An entry deleted from the overlay leaves this list stale.
    if (getSave().progress.history.length !== this.entries.length) this.relayout();
    super.update(dt);
  }

  private drawRow(r: Renderer, it: MenuItem, e: LogEntry): void {
    const focused = this.focused(it.id);
    const p = this.pressed(it.id) ? 1 : 0;
    const y = it.y + p;
    if (focused) drawSelectBar(r, it.x, y, it.w, it.h, this.t);
    else {
      r.ctx.globalAlpha = 0.55;
      r.rect(it.x + 1, y, it.w - 2, it.h, VOID.void);
      r.ctx.globalAlpha = 1;
      r.rect(it.x + 2, y + it.h - 1, it.w - 4, 1, VOID.grid);
    }
    const v = VERDICT_MARK[entryVerdict(e)];
    r.text(shortDate(e.at), it.x + 6, y + 5, { color: focused ? WHITE : GOLD });
    r.text(e.dayName, it.x + 50, y + 5, { color: focused ? WHITE : ITEM });
    r.text(v.mark, it.x + it.w - 10, y + 5, { align: 'center', color: focused ? WHITE : v.color });
    r.text(entryLifts(e), it.x + 6, y + 17, { font: 'small', color: focused ? WHITE : DIM });
  }

  protected draw(r: Renderer): void {
    const w = r.width;
    if (this.entries.length === 0) {
      r.text('NO WORKOUTS YET.', w / 2, TOP + 60, { align: 'center', color: DIM });
      r.text('FINISH ONE AND IT', w / 2, TOP + 76, { align: 'center', color: DIM });
      r.text('SHOWS UP HERE.', w / 2, TOP + 87, { align: 'center', color: DIM });
    }
    const ctx = r.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, TOP - 2, w, r.height - TOP + 2);
    ctx.clip();
    // Only the rows in view: the log holds up to 2000 workouts.
    const pitch = ROW_H + ROW_GAP;
    const first = Math.max(0, Math.floor(this.scroll.y / pitch));
    const last = Math.min(
      this.entries.length,
      Math.ceil((this.scroll.y + r.height - TOP) / pitch) + 1,
    );
    for (let i = first; i < last; i++) {
      // The items are the back arrow, then one row per entry, newest first.
      const it = this.menu.items[i + 1];
      const e = it ? this.byId.get(it.id) : undefined;
      if (it && e) this.drawRow(r, it, e);
    }
    ctx.restore();
    // Scroll hint: a thin bar on the right edge.
    if (this.scroll.max > 0) {
      const viewH = r.height - TOP;
      const barH = Math.max(12, Math.round((viewH * viewH) / (viewH + this.scroll.max)));
      const barY = TOP + Math.round(((viewH - barH) * this.scroll.y) / this.scroll.max);
      r.rect(w - 3, barY, 2, barH, VOID.haze);
    }
    drawHeader(r, 'HISTORY', {
      focused: this.focused('back'),
      pressed: this.pressed('back'),
      t: this.t,
    });
  }
}
