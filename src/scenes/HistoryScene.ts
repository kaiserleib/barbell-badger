import type { ScenePointer } from '../engine/scene';
import { CYAN, PINK, VOID, WHITE } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import type { LogEntry } from '../lift';
import { liftName } from '../lift';
import { getSave } from '../meta';
import { DIM, drawSelectBar, GOLD, MenuScene, sfx, type MenuItem } from '../ui';
import { backItem, drawHeader, HEADER_H, Scroller } from './common';
import { flow } from './flow';

const ROW_H = 30;
const ROW_GAP = 4;
const TOP = HEADER_H + 6;
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** "DEC 9" in local time. */
export function shortDate(at: number): string {
  const d = new Date(at);
  return `${MONTHS[d.getMonth()] ?? ''} ${d.getDate()}`;
}

/** Whether every set of an entry made its reps, some sets came up short, or some were skipped. */
export function entryVerdict(e: LogEntry): 'made' | 'missed' | 'partial' {
  let short = false;
  let skipped = false;
  for (const l of e.lifts) {
    for (const s of l.sets) {
      if (s.done < 0) skipped = true;
      else if (s.done < s.reps) short = true;
    }
  }
  return short ? 'missed' : skipped ? 'partial' : 'made';
}

/** The lifts of an entry in one row, cut to fit: "SQUAT, BENCH PRESS, ..." or "4 LIFTS". */
export function entryLifts(e: LogEntry, maxChars = 30): string {
  const names = e.lifts.map((l) => liftName(l.lift));
  const all = names.join(', ');
  if (all.length <= maxChars) return all;
  return `${e.lifts.length} LIFTS`;
}

/** The training log, newest first. Tap a workout to see its sets. */
export class HistoryScene extends MenuScene {
  private readonly scroll = new Scroller();
  private entries: LogEntry[] = [];
  /** Content-space top of each row, by item id. */
  private rowTop = new Map<string, number>();
  private leaving = false;

  override enter(): void {
    this.entries = [...getSave().progress.history].reverse();
  }

  protected layout(w: number, h: number): void {
    this.entries = [...getSave().progress.history].reverse();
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
    if (this.scroll.pointer(e, TOP)) {
      this.menu.pointer({ ...e, type: 'cancel' });
      this.place();
      return;
    }
    if (e.type === 'down' && e.y < TOP) {
      const b = backItem();
      if (e.y > b.y + b.h + 4) return;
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
    const at = Number(it.id.slice(1));
    sfx('ui_confirm');
    this.later(() => flow.entry({ at }));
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
    for (const it of this.menu.items) {
      if (it.id === 'back') continue;
      if (it.y + it.h < TOP - 2 || it.y > r.height) continue;
      const e = this.entries.find((x) => `e${x.at}` === it.id);
      if (!e) continue;
      const focused = this.focused(it.id);
      const p = this.pressed(it.id) ? 1 : 0;
      const y = it.y + p;
      if (focused) drawSelectBar(r, it.x, y, it.w, it.h, this.t);
      else {
        ctx.globalAlpha = 0.55;
        r.rect(it.x + 1, y, it.w - 2, it.h, VOID.void);
        ctx.globalAlpha = 1;
        r.rect(it.x + 2, y + it.h - 1, it.w - 4, 1, VOID.grid);
      }
      const v = entryVerdict(e);
      const mark = v === 'made' ? '+' : v === 'missed' ? '×' : '-';
      const markColor = v === 'made' ? CYAN.light : v === 'missed' ? PINK.light : DIM;
      r.text(shortDate(e.at), it.x + 6, y + 5, { color: focused ? WHITE : GOLD });
      r.text(e.dayName, it.x + 50, y + 5, { color: focused ? WHITE : CYAN.light });
      r.text(mark, it.x + it.w - 10, y + 5, {
        align: 'center',
        color: focused ? WHITE : markColor,
      });
      r.text(entryLifts(e), it.x + 6, y + 17, { font: 'small', color: focused ? WHITE : DIM });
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
