import { CYAN, PINK, VIOLET, WHITE } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { fmtWeight, incIn, liftName, type CustomSlot } from '../lift';
import { getSettings } from '../meta';
import {
  BANDS_CYAN,
  bigTextWidth,
  dim,
  DIM,
  drawBigText,
  drawButton,
  drawPanel,
  drawSelectBar,
  MenuScene,
  sfx,
  type MenuItem,
} from '../ui';
import { flow } from './flow';

export interface SlotData {
  slot: CustomSlot;
  onSave: (s: CustomSlot) => void;
  onRemove: () => void;
}

/** Increments offered, in pounds (kilograms show half). */
export const INC_STEPS_LB: readonly number[] = [0, 1.25, 2.5, 5, 10, 20];

type Field = 'sets' | 'min' | 'max' | 'inc';
const FIELDS: readonly Field[] = ['sets', 'min', 'max', 'inc'];
const LABELS: Readonly<Record<Field, string>> = {
  sets: 'SETS',
  min: 'REPS MIN',
  max: 'REPS MAX',
  inc: 'INCREMENT',
};

/** One step of a field, with the rules between them kept (max never below min). */
export function stepSlot(s: CustomSlot, field: Field, dir: number): CustomSlot {
  const d = dir > 0 ? 1 : -1;
  const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
  switch (field) {
    case 'sets':
      return { ...s, sets: clamp(s.sets + d, 1, 10) };
    case 'min': {
      const min = clamp(s.min + d, 1, 50);
      return { ...s, min, max: Math.max(min, s.max) };
    }
    case 'max':
      return { ...s, max: clamp(s.max + d, s.min, 50) };
    case 'inc': {
      let i = INC_STEPS_LB.indexOf(s.inc);
      if (i < 0) {
        // An odd stored value: start from the nearest step below it.
        i = INC_STEPS_LB.filter((v) => v <= s.inc).length - 1;
        if (d < 0) i++;
      }
      const next = INC_STEPS_LB[clamp(i + d, 0, INC_STEPS_LB.length - 1)];
      return { ...s, inc: next ?? s.inc };
    }
  }
}

/** The rule a slot runs, in two short rows. */
export function slotRule(s: CustomSlot): [string, string] {
  if (s.max > s.min) return ['ADD REPS UNTIL ALL SETS HIT', 'THE TOP, THEN ADD WEIGHT.'];
  return ['ADD WEIGHT EVERY TIME', 'YOU MAKE ALL SETS.'];
}

const ROW = 26;

/** Edits one lift of a custom day: sets, rep range and increment. */
export class SlotOverlay extends MenuScene {
  private data: SlotData | null = null;
  private slot: CustomSlot = { lift: 'squat', sets: 3, min: 5, max: 5, inc: 5 };
  private boxY = 0;
  private boxH = 0;
  private ruleY = 0;
  private closing = false;

  constructor() {
    super();
    this.backdrop = false;
  }

  override enter(data?: unknown): void {
    if (!data) return;
    this.data = data as SlotData;
    this.slot = { ...this.data.slot };
  }

  protected layout(w: number, h: number): void {
    this.boxH = 34 + FIELDS.length * ROW + 30 + 3 * 28 + 6;
    this.boxY = Math.max(4, Math.floor((h - this.boxH) / 2));
    const items: MenuItem[] = [];
    let y = this.boxY + 34;
    for (const f of FIELDS) {
      const row = this.button(f, 16, y, w - 92, 22);
      row.adjustable = true;
      items.push(
        row,
        this.button(`-${f}`, w - 74, y, 26, 22),
        this.button(`+${f}`, w - 44, y, 26, 22),
      );
      y += ROW;
    }
    this.ruleY = y + 2;
    y += 30;
    items.push(this.button('save', 36, y, w - 72, 22));
    items.push(this.button('remove', 36, y + 28, w - 72, 22));
    items.push(this.button('cancel', 36, y + 56, w - 72, 22));
    this.menu.setItems(items, this.menu.focused?.id);
  }

  private step(f: Field, dir: number): void {
    const next = stepSlot(this.slot, f, dir);
    if (JSON.stringify(next) === JSON.stringify(this.slot)) return;
    this.slot = next;
    sfx('ui_move');
  }

  protected override adjust(it: MenuItem, dx: number): void {
    if ((FIELDS as readonly string[]).includes(it.id)) this.step(it.id as Field, dx);
  }

  protected activate(it: MenuItem): void {
    if (this.closing || !this.data) return;
    const id = it.id;
    if (id.startsWith('-') || id.startsWith('+')) {
      this.step(id.slice(1) as Field, id.startsWith('+') ? 1 : -1);
      return;
    }
    // A tap on the row only focuses it (left/right then step it), as on start weights: the
    // − and + buttons beside it do the stepping, so a stray tap never changes a number.
    if ((FIELDS as readonly string[]).includes(id)) return;
    const data = this.data;
    if (id === 'cancel') {
      this.back();
      return;
    }
    sfx('ui_confirm');
    if (id === 'save') {
      this.closing = true;
      const s = { ...this.slot };
      this.later(() => {
        flow.closeOverlay();
        data.onSave(s);
      });
      return;
    }
    if (id === 'remove') {
      this.later(() =>
        flow.confirm({
          title: 'REMOVE?',
          lines: [`${liftName(this.slot.lift)} LEAVES THIS DAY.`],
          yes: 'REMOVE',
          no: 'KEEP IT',
          danger: true,
          onYes: () => {
            flow.closeOverlay();
            data.onRemove();
          },
        }),
      );
    }
  }

  protected override back(): void {
    if (this.closing) return;
    sfx('ui_back');
    this.closing = true;
    this.later(() => flow.closeOverlay());
  }

  private value(f: Field): string {
    const s = this.slot;
    if (f === 'sets') return String(s.sets);
    if (f === 'min') return String(s.min);
    if (f === 'max') return s.max === s.min ? 'SAME' : String(s.max);
    const unit = getSettings().unit;
    return s.inc === 0 ? 'NONE' : `${fmtWeight(incIn(unit, s.inc))} ${unit.toUpperCase()}`;
  }

  protected draw(r: Renderer): void {
    dim(r, 0.6);
    const w = r.width;
    drawPanel(r, 8, this.boxY, w - 16, this.boxH, VIOLET);
    const name = liftName(this.slot.lift);
    const scale = bigTextWidth(name, 2) <= w - 32 ? 2 : 1;
    drawBigText(r, name, w / 2, this.boxY + (scale === 2 ? 6 : 9), scale, BANDS_CYAN);
    const s = this.slot;
    const reps = s.max > s.min ? `${s.min}-${s.max}` : String(s.min);
    r.text(`${s.sets}×${reps}`, w / 2, this.boxY + 22, {
      align: 'center',
      color: DIM,
      font: 'small',
    });
    for (const it of this.menu.items) {
      const o = { focused: this.focused(it.id), pressed: this.pressed(it.id), t: this.t };
      const id = it.id;
      if (id.startsWith('-') || id.startsWith('+')) {
        const p = o.pressed ? 1 : 0;
        if (o.focused) drawSelectBar(r, it.x, it.y + p, it.w, it.h, this.t);
        else {
          r.rect(it.x, it.y + p, it.w, it.h, CYAN.outline);
          r.rect(it.x + 1, it.y + 1 + p, it.w - 2, it.h - 2, CYAN.dark);
        }
        r.text(id[0] ?? '', it.x + it.w / 2, it.y + p + 7, { align: 'center', color: WHITE });
        continue;
      }
      if ((FIELDS as readonly string[]).includes(id)) {
        drawButton(r, it, LABELS[id as Field], { ...o, value: this.value(id as Field) });
        continue;
      }
      if (id === 'save') drawButton(r, it, 'SAVE', o);
      else if (id === 'remove')
        drawButton(r, it, 'REMOVE', { ...o, color: o.focused ? WHITE : PINK.light });
      else drawButton(r, it, 'CANCEL', o);
    }
    const [a, b] = slotRule(s);
    r.text(a, w / 2, this.ruleY + 2, { align: 'center', color: DIM, font: 'small' });
    r.text(b, w / 2, this.ruleY + 12, { align: 'center', color: DIM, font: 'small' });
  }
}
