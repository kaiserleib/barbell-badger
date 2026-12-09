import type { ScenePointer } from '../engine/scene';
import { CYAN, PINK, VOID, WHITE } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import {
  CUSTOM_ID,
  DAY_NAMES,
  liftName,
  MAX_DAYS,
  MAX_SLOTS,
  newSlot,
  normalizeCustom,
  type CustomProgram,
  type CustomSlot,
} from '../lift';
import { getSave, updateCustom } from '../meta';
import {
  DIM,
  drawButton,
  drawSelectBar,
  GOLD,
  hitTest,
  MenuScene,
  sfx,
  type MenuItem,
} from '../ui';
import { backItem, drawHeader, HEADER_H, Scroller } from './common';
import { flow } from './flow';

const TOP = HEADER_H + 6;
const ROW_H = 22;
const GAP = 3;
const DAY_GAP = 8;

/** "SQUAT 3×5", "DB ROW 3×8-12". */
export function slotLabel(s: CustomSlot): string {
  const reps = s.max > s.min ? `${s.min}-${s.max}` : String(s.min);
  return `${s.sets}×${reps}`;
}

/** A deep copy, so edits never touch the save until SAVE. */
export function copyCustom(c: CustomProgram): CustomProgram {
  return {
    perWeek: c.perWeek,
    days: c.days.map((d) => ({ name: d.name, slots: d.slots.map((s) => ({ ...s })) })),
  };
}

/** The first day name the routine isn't using yet. */
export function freeDayName(c: CustomProgram): string {
  const used = new Set(c.days.map((d) => d.name));
  return DAY_NAMES.find((n) => !used.has(n)) ?? `DAY ${c.days.length + 1}`;
}

interface Heading {
  name: string;
  y: number;
}

/** Your own routine: days, the lifts in each, and their sets and reps. */
export class CustomScene extends MenuScene {
  private readonly scroll = new Scroller();
  private copy: CustomProgram = normalizeCustom(null);
  private saved = '';
  private rowTop = new Map<string, number>();
  private heads: Heading[] = [];
  private noteT = 0;
  private leaving = false;

  override enter(): void {
    this.copy = copyCustom(getSave().progress.custom);
    this.saved = JSON.stringify(this.copy);
  }

  private get dirty(): boolean {
    return JSON.stringify(this.copy) !== this.saved;
  }

  protected layout(w: number, h: number): void {
    const items: MenuItem[] = [backItem()];
    this.rowTop.clear();
    this.heads = [];
    let y = 0;
    const add = (id: string, x: number, width: number, height = ROW_H): MenuItem => {
      const it = this.button(id, x, 0, width, height);
      this.rowTop.set(id, y);
      items.push(it);
      return it;
    };
    add('perWeek', 8, w - 16).adjustable = true;
    y += ROW_H + DAY_GAP;
    this.copy.days.forEach((d, di) => {
      this.heads.push({ name: d.name, y });
      if (this.copy.days.length > 1) add(`rm${di}`, w - 34, 26);
      y += ROW_H + GAP;
      d.slots.forEach((_, si) => {
        add(`s${di}_${si}`, 16, w - 24);
        y += ROW_H + GAP;
      });
      if (d.slots.length < MAX_SLOTS) {
        add(`add${di}`, 16, w - 24);
        y += ROW_H + GAP;
      }
      y += DAY_GAP;
    });
    if (this.copy.days.length < MAX_DAYS) {
      add('addDay', 8, w - 16);
      y += ROW_H + GAP;
    }
    y += 6;
    add('save', 40, w - 80);
    y += ROW_H + 10;
    this.scroll.setContent(y, h - TOP);
    this.menu.setItems(items, this.menu.focused?.id ?? 'perWeek');
    this.place();
  }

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
    this.scroll.reveal(top - (it?.id.startsWith('s') ? 0 : ROW_H), top + ROW_H, this.height - TOP);
    this.place();
  }

  protected override tick(dt: number): void {
    this.noteT = Math.max(0, this.noteT - dt);
  }

  private setPerWeek(dir: number): void {
    const n = this.copy.perWeek + dir;
    this.copy.perWeek = n > 6 ? 1 : n < 1 ? 6 : n;
    sfx('ui_move');
  }

  protected override adjust(it: MenuItem, dx: number): void {
    if (it.id === 'perWeek') this.setPerWeek(dx);
  }

  protected activate(it: MenuItem): void {
    if (this.leaving) return;
    const id = it.id;
    if (id === 'back') {
      this.back();
      return;
    }
    if (id === 'perWeek') {
      this.setPerWeek(1);
      return;
    }
    sfx('ui_confirm');
    if (id === 'save') {
      this.save();
      return;
    }
    if (id === 'addDay') {
      this.copy.days.push({ name: freeDayName(this.copy), slots: [newSlot('squat')] });
      this.relayout();
      return;
    }
    if (id.startsWith('rm')) {
      const di = Number(id.slice(2));
      const day = this.copy.days[di];
      if (!day) return;
      this.later(() =>
        flow.confirm({
          title: 'REMOVE DAY?',
          lines: [`${day.name} AND ITS LIFTS GO.`],
          yes: 'REMOVE',
          no: 'KEEP IT',
          danger: true,
          onYes: () => {
            this.copy.days.splice(di, 1);
            this.relayout();
          },
        }),
      );
      return;
    }
    if (id.startsWith('add')) {
      const di = Number(id.slice(3));
      this.later(() =>
        flow.liftPicker({
          onPick: (lift) => {
            const d = this.copy.days[di];
            if (!d || d.slots.length >= MAX_SLOTS) return;
            d.slots.push(newSlot(lift));
            this.relayout();
          },
        }),
      );
      return;
    }
    if (id.startsWith('s')) {
      const [di, si] = id.slice(1).split('_').map(Number);
      const slot = this.copy.days[di ?? -1]?.slots[si ?? -1];
      if (!slot || di === undefined || si === undefined) return;
      this.later(() =>
        flow.slot({
          slot: { ...slot },
          onSave: (s) => {
            const d = this.copy.days[di];
            if (d) d.slots[si] = s;
            this.relayout();
          },
          onRemove: () => {
            this.copy.days[di]?.slots.splice(si, 1);
            this.relayout();
          },
        }),
      );
    }
  }

  private get isCurrent(): boolean {
    return getSave().progress.program === CUSTOM_ID;
  }

  private save(): void {
    if (this.copy.days.some((d) => d.slots.length === 0)) {
      this.noteT = 2.5;
      return;
    }
    const isCurrent = this.isCurrent;
    const go = (): void => {
      updateCustom(normalizeCustom(this.copy));
      this.saved = JSON.stringify(this.copy);
      this.leaving = true;
      if (isCurrent) flow.home();
      else flow.startWeights({ program: CUSTOM_ID });
    };
    // Saving the routine being run drops its workout in progress (updateCustom), so ask first,
    // as switching programs does. Nothing changed: nothing is dropped.
    const w = getSave().progress.workout;
    if (isCurrent && this.dirty && w && w.program === CUSTOM_ID) {
      this.later(() =>
        flow.confirm({
          title: 'SAVE?',
          lines: ['THE WORKOUT IN PROGRESS', 'IS DROPPED. HISTORY STAYS.'],
          yes: 'SAVE',
          no: 'CANCEL',
          danger: true,
          onYes: go,
        }),
      );
      return;
    }
    if (isCurrent && !this.dirty) {
      this.leaving = true;
      this.later(() => flow.home());
      return;
    }
    this.leaving = true;
    this.later(go);
  }

  protected override back(): void {
    if (this.leaving) return;
    sfx('ui_back');
    if (!this.dirty) {
      this.leaving = true;
      this.later(() => flow.programs());
      return;
    }
    this.later(() =>
      flow.confirm({
        title: 'DISCARD?',
        lines: ['YOUR CHANGES ARE NOT SAVED.'],
        yes: 'DISCARD',
        no: 'KEEP EDITING',
        danger: true,
        onYes: () => flow.programs(),
      }),
    );
  }

  protected draw(r: Renderer): void {
    const w = r.width;
    const ctx = r.ctx;
    const sy = Math.round(this.scroll.y);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, TOP - 2, w, r.height - TOP + 2);
    ctx.clip();
    for (const hd of this.heads) {
      const y = TOP + hd.y - sy;
      if (y > r.height || y + ROW_H < TOP - 2) continue;
      r.text(hd.name, 12, y + 7, { color: GOLD });
      r.rect(12, y + ROW_H - 3, w - 50, 1, VOID.grid);
    }
    for (const it of this.menu.items) {
      if (it.id === 'back') continue;
      if (it.y > r.height || it.y + it.h < TOP - 2) continue;
      const o = { focused: this.focused(it.id), pressed: this.pressed(it.id), t: this.t };
      const id = it.id;
      if (id === 'perWeek') {
        drawButton(r, it, 'WORKOUTS A WEEK', { ...o, value: String(this.copy.perWeek) });
      } else if (id.startsWith('rm')) {
        const p = o.pressed ? 1 : 0;
        if (o.focused) drawSelectBar(r, it.x, it.y + p, it.w, it.h, this.t);
        r.text('×', it.x + it.w / 2, it.y + p + 7, {
          align: 'center',
          color: o.focused ? WHITE : PINK.light,
        });
      } else if (id.startsWith('add')) {
        drawButton(r, it, id === 'addDay' ? '+ ADD DAY' : '+ ADD LIFT', {
          ...o,
          color: o.focused ? WHITE : CYAN.base,
          bare: true,
        });
      } else if (id === 'save') {
        drawButton(r, it, this.dirty || !this.isCurrent ? 'SAVE' : 'SAVED', o);
      } else if (id.startsWith('s')) {
        const [di, si] = id.slice(1).split('_').map(Number);
        const slot = this.copy.days[di ?? -1]?.slots[si ?? -1];
        if (slot) drawButton(r, it, liftName(slot.lift), { ...o, value: slotLabel(slot) });
      }
    }
    ctx.restore();
    if (this.scroll.max > 0) {
      const viewH = r.height - TOP;
      const barH = Math.max(12, Math.round((viewH * viewH) / (viewH + this.scroll.max)));
      const barY = TOP + Math.round(((viewH - barH) * this.scroll.y) / this.scroll.max);
      r.rect(w - 3, barY, 2, barH, VOID.haze);
    }
    drawHeader(r, 'CUSTOM', {
      focused: this.focused('back'),
      pressed: this.pressed('back'),
      t: this.t,
    });
    if (this.noteT > 0) {
      r.rect(0, r.height - 24, w, 24, VOID.void);
      r.text('EVERY DAY NEEDS A LIFT.', w / 2, r.height - 16, {
        align: 'center',
        color: PINK.light,
      });
    } else if (this.copy.days.length === 0) {
      r.text('NO DAYS', w / 2, TOP + 60, { align: 'center', color: DIM });
    }
  }
}
