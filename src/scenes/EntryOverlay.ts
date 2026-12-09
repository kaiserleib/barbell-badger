import { measure } from '../gfx/font';
import { CYAN, PINK, VIOLET, WHITE } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { fmtWeight, liftName, type Change, type LogEntry, type LoggedSet } from '../lift';
import { deleteEntry, getSave } from '../meta';
import {
  BANDS_CYAN,
  dim,
  DIM,
  drawBigText,
  drawButton,
  drawPanel,
  GOLD,
  MenuScene,
  sfx,
  type MenuItem,
} from '../ui';
import { weightLabel } from './common';
import { flow } from './flow';
import { shortDate } from './HistoryScene';

export interface EntryData {
  at: number;
}

const LINE_H = 10;
/** Characters of set text per row inside the panel. */
const SET_CHARS = 46;

interface Line {
  text: string;
  color: string;
  font?: 'ui' | 'small';
  /** Extra gap above, px. */
  gap?: number;
  /** Per-set pieces drawn one after another (sets rows). */
  pieces?: { text: string; color: string }[];
}

function setText(s: LoggedSet): string {
  const reps = s.done < 0 ? '-' : String(s.done);
  return `${weightLabel(s.weight)}×${reps}`;
}

function setColor(s: LoggedSet): string {
  if (s.done < 0) return DIM;
  return s.done < s.reps ? PINK.light : CYAN.light;
}

function changeText(c: Change, unit: string): string {
  const name = liftName(c.lift);
  if (c.kind === 'skip') return `${name}: SKIPPED`;
  if (c.kind === 'same') return `${name}: STAYS ${fmtWeight(c.to)}`;
  const arrow = c.kind === 'up' ? '↑' : '↓';
  return `${name} ${arrow} ${fmtWeight(c.from)}→${fmtWeight(c.to)} ${unit.toUpperCase()}`;
}

/** The body of the entry as lines, sets wrapped into rows. */
export function entryLines(e: LogEntry): Line[] {
  const out: Line[] = [];
  for (const l of e.lifts) {
    out.push({ text: liftName(l.lift), color: GOLD, gap: out.length > 0 ? 4 : 0 });
    let row: { text: string; color: string }[] = [];
    let len = 0;
    for (const s of l.sets) {
      const t = setText(s);
      if (len > 0 && len + 1 + t.length > SET_CHARS) {
        out.push({ text: '', color: DIM, font: 'small', pieces: row });
        row = [];
        len = 0;
      }
      row.push({ text: t, color: setColor(s) });
      len += (len > 0 ? 1 : 0) + t.length;
    }
    if (row.length > 0) out.push({ text: '', color: DIM, font: 'small', pieces: row });
  }
  if (e.changes.length > 0) {
    out.push({ text: 'NEXT TIME', color: GOLD, gap: 6 });
    for (const c of e.changes) {
      const color = c.kind === 'up' ? CYAN.light : c.kind === 'down' ? PINK.light : DIM;
      out.push({ text: changeText(c, e.unit), color, font: 'small' });
    }
  }
  return out;
}

/** One logged workout: every set, what changed, and a way to delete it. */
export class EntryOverlay extends MenuScene {
  private at = 0;
  private entry: LogEntry | null = null;
  private lines: Line[] = [];
  private shown = 0;
  private boxY = 0;
  private boxH = 0;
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

  private bodyH(n: number): number {
    let h = 0;
    for (let i = 0; i < n; i++) h += LINE_H + (this.lines[i]?.gap ?? 0);
    return h;
  }

  protected layout(w: number, h: number): void {
    const chrome = 44 + 64; // title block + buttons
    const maxBody = h - 20 - chrome - LINE_H; // room for "+N MORE"
    let n = this.lines.length;
    while (n > 0 && this.bodyH(n) > maxBody) n--;
    this.shown = n;
    const more = n < this.lines.length ? LINE_H : 0;
    this.boxH = chrome + this.bodyH(n) + more;
    this.boxY = Math.max(10, Math.floor((h - this.boxH) / 2));
    const y = this.boxY + this.boxH - 60;
    this.menu.setItems(
      [this.button('close', 30, y, w - 60, 22), this.button('delete', 30, y + 28, w - 60, 22)],
      'close',
    );
  }

  protected activate(it: MenuItem): void {
    if (this.closing) return;
    if (it.id === 'close') {
      this.back();
      return;
    }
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

  protected draw(r: Renderer): void {
    dim(r, 0.6);
    const w = r.width;
    drawPanel(r, 8, this.boxY, w - 16, this.boxH, VIOLET);
    const e = this.entry;
    if (!e) {
      r.text('NOT FOUND', w / 2, this.boxY + 20, { align: 'center', color: DIM });
    } else {
      drawBigText(r, e.dayName, w / 2, this.boxY + 9, e.dayName.length > 10 ? 1 : 2, BANDS_CYAN);
      const d = new Date(e.at);
      const time = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
      r.text(`${shortDate(e.at)}  ${time}`, w / 2, this.boxY + 30, { align: 'center', color: DIM });
      let y = this.boxY + 44;
      for (let i = 0; i < this.shown; i++) {
        const l = this.lines[i];
        if (!l) continue;
        y += l.gap ?? 0;
        if (l.pieces) {
          let x = 18;
          for (const p of l.pieces) {
            r.text(p.text, x, y + 1, { font: 'small', color: p.color });
            x += measure(p.text, 'small') + 5;
          }
        } else {
          r.text(l.text, 18, y, { font: l.font ?? 'ui', color: l.color });
        }
        y += LINE_H;
      }
      if (this.shown < this.lines.length)
        r.text(`+${this.lines.length - this.shown} MORE`, 18, y, { font: 'small', color: DIM });
    }
    for (const it of this.menu.items) {
      const o = { focused: this.focused(it.id), pressed: this.pressed(it.id), t: this.t };
      if (it.id === 'delete')
        drawButton(r, it, 'DELETE', { ...o, color: o.focused ? WHITE : PINK.light });
      else drawButton(r, it, 'CLOSE', o);
    }
  }
}
