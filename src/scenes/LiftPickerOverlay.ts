import type { ScenePointer } from '../engine/scene';
import { VIOLET, VOID } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { LIFTS, type Equipment, type Lift } from '../lift';
import {
  BANDS_CYAN,
  dim,
  DIM,
  drawBigText,
  drawButton,
  drawPanel,
  GOLD,
  hitTest,
  MenuScene,
  sfx,
  type MenuItem,
} from '../ui';
import { Scroller } from './common';
import { flow } from './flow';

export interface LiftPickerData {
  onPick: (lift: string) => void;
}

const GROUPS: readonly { equipment: Equipment; label: string }[] = [
  { equipment: 'barbell', label: 'BARBELL' },
  { equipment: 'dumbbell', label: 'DUMBBELL' },
  { equipment: 'bodyweight', label: 'BODYWEIGHT' },
  { equipment: 'machine', label: 'MACHINE' },
  { equipment: 'cable', label: 'CABLE' },
];

const ROW_H = 22;
const ROW_GAP = 2;
const HEAD_H = 16;

/** The lift list in groups, in content coordinates. */
export function pickerRows(lifts: readonly Lift[]): {
  head: { label: string; y: number }[];
  rows: { lift: Lift; y: number }[];
  height: number;
} {
  const head: { label: string; y: number }[] = [];
  const rows: { lift: Lift; y: number }[] = [];
  let y = 0;
  for (const g of GROUPS) {
    const ls = lifts.filter((l) => l.equipment === g.equipment);
    if (ls.length === 0) continue;
    head.push({ label: g.label, y });
    y += HEAD_H;
    for (const l of ls) {
      rows.push({ lift: l, y });
      y += ROW_H + ROW_GAP;
    }
    y += 4;
  }
  return { head, rows, height: y };
}

/** Every lift in the library, grouped by equipment; tap one to add it. */
export class LiftPickerOverlay extends MenuScene {
  private data: LiftPickerData = { onPick: () => {} };
  private readonly scroll = new Scroller();
  private readonly list = pickerRows(LIFTS);
  private rowTop = new Map<string, number>();
  private boxY = 0;
  private boxH = 0;
  private listTop = 0;
  private listBottom = 0;
  private closing = false;

  constructor() {
    super();
    this.backdrop = false;
  }

  override enter(data?: unknown): void {
    if (data) this.data = data as LiftPickerData;
  }

  protected layout(w: number, h: number): void {
    this.boxY = 8;
    this.boxH = h - 16;
    this.listTop = this.boxY + 30;
    this.listBottom = this.boxY + this.boxH - 36;
    this.scroll.setContent(this.list.height, this.listBottom - this.listTop);
    this.rowTop.clear();
    const items: MenuItem[] = [];
    for (const row of this.list.rows) {
      this.rowTop.set(row.lift.id, row.y);
      items.push(this.button(row.lift.id, 18, 0, w - 36, ROW_H));
    }
    items.push(this.button('cancel', 50, this.listBottom + 8, w - 100, 22));
    this.menu.setItems(items, this.menu.focused?.id);
    this.place();
  }

  private place(): void {
    for (const it of this.menu.items) {
      const top = this.rowTop.get(it.id);
      if (top !== undefined) it.y = this.listTop + top - Math.round(this.scroll.y);
    }
  }

  override onPointer(e: ScenePointer): void {
    if (e.type === 'down' && (e.y < this.listTop || e.y > this.listBottom)) {
      // Rows scrolled out of the list window can't be tapped through the title or CANCEL.
      const hit = this.menu.items[hitTest(this.menu.items, e.x, e.y)];
      if (hit && hit.id !== 'cancel') return;
      super.onPointer(e);
      return;
    }
    if (this.scroll.pointer(e, this.listTop)) {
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
    // Keep the group heading in view above the first lift of a group.
    this.scroll.reveal(top - HEAD_H, top + ROW_H, this.listBottom - this.listTop);
    this.place();
  }

  protected activate(it: MenuItem): void {
    if (this.closing) return;
    if (it.id === 'cancel') {
      this.back();
      return;
    }
    sfx('ui_confirm');
    this.closing = true;
    const fn = this.data.onPick;
    const id = it.id;
    this.later(() => {
      flow.closeOverlay();
      fn(id);
    });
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
    drawBigText(r, 'PICK A LIFT', w / 2, this.boxY + 9, 2, BANDS_CYAN);
    const ctx = r.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.rect(10, this.listTop, w - 20, this.listBottom - this.listTop);
    ctx.clip();
    const sy = Math.round(this.scroll.y);
    for (const h of this.list.head) {
      const y = this.listTop + h.y - sy;
      if (y > this.listBottom || y + HEAD_H < this.listTop) continue;
      r.text(h.label, 20, y + 4, { color: GOLD });
      r.rect(20, y + 13, w - 40, 1, VOID.grid);
    }
    for (const it of this.menu.items) {
      if (it.id === 'cancel') continue;
      if (it.y > this.listBottom || it.y + it.h < this.listTop) continue;
      const lift = LIFTS.find((l) => l.id === it.id);
      drawButton(r, it, lift?.name ?? it.id, {
        focused: this.focused(it.id),
        pressed: this.pressed(it.id),
        t: this.t,
        bare: true,
      });
    }
    ctx.restore();
    if (this.scroll.max > 0) {
      const viewH = this.listBottom - this.listTop;
      const barH = Math.max(12, Math.round((viewH * viewH) / (viewH + this.scroll.max)));
      const barY = this.listTop + Math.round(((viewH - barH) * this.scroll.y) / this.scroll.max);
      r.rect(w - 14, barY, 2, barH, VOID.haze);
    }
    const cancel = this.menu.items[this.menu.items.length - 1];
    if (cancel)
      drawButton(r, cancel, 'CANCEL', {
        focused: this.focused('cancel'),
        pressed: this.pressed('cancel'),
        t: this.t,
      });
    if (this.list.rows.length === 0)
      r.text('NO LIFTS', w / 2, this.listTop + 20, { align: 'center', color: DIM });
  }
}
