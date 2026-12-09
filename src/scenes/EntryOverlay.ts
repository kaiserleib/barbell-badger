import type { ScenePointer } from '../engine/scene';
import { measure } from '../gfx/font';
import { PINK, VIOLET, VOID, WHITE } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { liftName, type LogEntry, type LoggedSet } from '../lift';
import { deleteEntry, getSave } from '../meta';
import {
  BANDS_CYAN,
  bigTextWidth,
  dim,
  DIM,
  drawBigText,
  drawButton,
  drawPanel,
  ITEM,
  MenuScene,
  sfx,
  TEXT,
  type MenuItem,
} from '../ui';
import { Scroller, weightLabel } from './common';
import { flow } from './flow';
import { shortDate } from './HistoryScene';
import { changeLines } from './resultsModel';

export interface EntryData {
  at: number;
}

const PANEL_X = 8;
const LINE_H = 10;
/** Where the body's text starts and how wide a row of sets may run (small font). */
const TEXT_X = 18;
const SETS_W = 204;
const PIECE_GAP = 5;
/** The panel above the body: the day's name and the date. */
const HEAD_H = 42;
/** The panel under the body: CLOSE and DELETE. */
const FOOT_H = 38;

export interface EntryLine {
  text: string;
  color: string;
  font: 'ui' | 'small';
  /** Extra gap above, px. */
  gap: number;
  /** Per-set pieces drawn one after another (rows of sets). */
  pieces?: { text: string; color: string }[];
  /** Drawn right-aligned (a change's "185 → 190 LB"). */
  right?: string;
  rightColor?: string;
}

/** "185×5", "BW×12", or "185×-" for a set left empty. */
export function setText(s: LoggedSet): string {
  return `${weightLabel(s.weight)}×${s.done < 0 ? '-' : String(s.done)}`;
}

function setColor(s: LoggedSet): string {
  if (s.done < 0) return DIM;
  return s.done < s.reps ? PINK.light : TEXT;
}

/** The body of an entry as lines: each lift and its sets (wrapped to fit), then NEXT TIME. */
export function entryLines(e: LogEntry): EntryLine[] {
  const out: EntryLine[] = [];
  for (const l of e.lifts) {
    out.push({ text: liftName(l.lift), color: ITEM, font: 'ui', gap: out.length > 0 ? 4 : 0 });
    let row: { text: string; color: string }[] = [];
    let w = 0;
    for (const s of l.sets) {
      const t = setText(s);
      const tw = measure(t, 'small');
      if (row.length > 0 && w + PIECE_GAP + tw > SETS_W) {
        out.push({ text: '', color: DIM, font: 'small', gap: 0, pieces: row });
        row = [];
        w = 0;
      }
      w += (row.length > 0 ? PIECE_GAP : 0) + tw;
      row.push({ text: t, color: setColor(s) });
    }
    if (row.length > 0) out.push({ text: '', color: DIM, font: 'small', gap: 0, pieces: row });
  }
  const changes = changeLines(e);
  if (changes.length > 0) {
    out.push({ text: 'NEXT TIME', color: DIM, font: 'ui', gap: 6 });
    for (const c of changes) {
      out.push({
        text: c.name,
        color: ITEM,
        font: 'small',
        gap: 0,
        right: c.value,
        rightColor: c.color,
      });
    }
  }
  return out;
}

/** Height of the body's lines, px. */
export function linesHeight(lines: readonly EntryLine[]): number {
  return lines.reduce((h, l) => h + l.gap + LINE_H, 0);
}

/** "DEC 9 2026  18:05" in local time. */
export function entryWhen(at: number): string {
  const d = new Date(at);
  const time = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${shortDate(at)} ${d.getFullYear()}  ${time}`;
}

/** One logged workout: every set, what changed, and a way to delete it. The body scrolls. */
export class EntryOverlay extends MenuScene {
  private at = 0;
  private entry: LogEntry | null = null;
  private lines: EntryLine[] = [];
  private readonly scroll = new Scroller();
  private boxY = 0;
  private boxH = 0;
  private bodyTop = 0;
  private bodyBottom = 0;
  private dragging = false;
  private closing = false;

  constructor() {
    super();
    this.backdrop = false;
  }

  override enter(data?: unknown): void {
    if (data) this.at = (data as EntryData).at;
    this.entry = getSave().progress.history.find((e) => e.at === this.at) ?? null;
    this.lines = this.entry ? entryLines(this.entry) : [];
  }

  protected layout(w: number, h: number): void {
    const contentH = this.entry ? linesHeight(this.lines) : 20;
    this.boxH = Math.min(h - 20, HEAD_H + contentH + 6 + FOOT_H);
    this.boxY = Math.max(10, Math.floor((h - this.boxH) / 2));
    this.bodyTop = this.boxY + HEAD_H;
    this.bodyBottom = this.boxY + this.boxH - FOOT_H;
    this.scroll.setContent(contentH + 6, this.bodyBottom - this.bodyTop);
    const y = this.bodyBottom + 6;
    const half = Math.floor((w - 2 * PANEL_X - 16 - 6) / 2);
    this.menu.setItems(
      [
        this.button('close', PANEL_X + 8, y, half, 24),
        this.button('delete', PANEL_X + 8 + half + 6, y, half, 24),
      ],
      this.menu.focused?.id ?? 'close',
    );
  }

  override onPointer(e: ScenePointer): void {
    // Drags that start in the body scroll it; presses elsewhere go to the buttons.
    if (e.type === 'down') this.dragging = e.y >= this.bodyTop && e.y < this.bodyBottom;
    if (this.dragging && this.scroll.pointer(e, this.bodyTop)) {
      this.menu.pointer({ ...e, type: 'cancel' });
      return;
    }
    super.onPointer(e);
  }

  /** Up and down scroll the body; left and right move between CLOSE and DELETE. */
  protected override nav(dx: number, dy: number): void {
    if (dy !== 0 && dx === 0) {
      if (this.scroll.max > 0) {
        this.scroll.y = Math.min(this.scroll.max, Math.max(0, this.scroll.y + dy * LINE_H * 3));
      }
      return;
    }
    super.nav(dx, dy);
  }

  protected activate(it: MenuItem): void {
    if (this.closing) return;
    if (it.id === 'close') {
      this.back();
      return;
    }
    if (!this.entry) return;
    sfx('ui_confirm');
    const at = this.at;
    this.later(() =>
      flow.confirm({
        title: 'DELETE?',
        lines: ['THIS WORKOUT LEAVES THE LOG.', 'WEIGHTS STAY WHERE THEY ARE.'],
        yes: 'DELETE',
        no: 'KEEP IT',
        danger: true,
        onYes: () => {
          deleteEntry(at);
          flow.closeOverlay();
        },
      }),
    );
  }

  protected override back(): void {
    if (this.closing) return;
    sfx('ui_back');
    this.closing = true;
    this.later(() => flow.closeOverlay());
  }

  private drawBody(r: Renderer): void {
    const right = r.width - TEXT_X;
    const ctx = r.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.rect(PANEL_X + 2, this.bodyTop, r.width - 2 * PANEL_X - 4, this.bodyBottom - this.bodyTop);
    ctx.clip();
    let y = this.bodyTop - Math.round(this.scroll.y);
    for (const l of this.lines) {
      y += l.gap;
      if (y + LINE_H >= this.bodyTop && y <= this.bodyBottom) {
        if (l.pieces) {
          let x = TEXT_X;
          for (const p of l.pieces) {
            r.text(p.text, x, y + 1, { font: 'small', color: p.color });
            x += measure(p.text, 'small') + PIECE_GAP;
          }
        } else {
          r.text(l.text, TEXT_X, y, { font: l.font, color: l.color });
          if (l.right)
            r.text(l.right, right, y, { font: l.font, color: l.rightColor, align: 'right' });
        }
      }
      y += LINE_H;
    }
    ctx.restore();
    if (this.scroll.max > 0) {
      const viewH = this.bodyBottom - this.bodyTop;
      const barH = Math.max(12, Math.round((viewH * viewH) / (viewH + this.scroll.max)));
      const barY = this.bodyTop + Math.round(((viewH - barH) * this.scroll.y) / this.scroll.max);
      r.rect(r.width - PANEL_X - 6, barY, 2, barH, VOID.haze);
    }
  }

  protected draw(r: Renderer): void {
    dim(r, 0.6);
    const w = r.width;
    drawPanel(r, PANEL_X, this.boxY, w - 2 * PANEL_X, this.boxH, VIOLET);
    const e = this.entry;
    if (!e) {
      r.text('NOT FOUND', w / 2, this.bodyTop + 4, { align: 'center', color: DIM });
    } else {
      const scale = bigTextWidth(e.dayName, 2) <= w - 2 * PANEL_X - 16 ? 2 : 1;
      drawBigText(r, e.dayName, w / 2, this.boxY + (scale === 2 ? 8 : 12), scale, BANDS_CYAN);
      r.text(entryWhen(e.at), w / 2, this.boxY + 28, { align: 'center', color: DIM });
      this.drawBody(r);
    }
    for (const it of this.menu.items) {
      const o = { focused: this.focused(it.id), pressed: this.pressed(it.id), t: this.t };
      if (it.id === 'delete')
        drawButton(r, it, 'DELETE', {
          ...o,
          color: o.focused ? WHITE : PINK.light,
          disabled: !e,
        });
      else drawButton(r, it, 'CLOSE', o);
    }
  }
}
