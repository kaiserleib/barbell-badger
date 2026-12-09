import type { ScenePointer } from '../engine/scene';
import { CYAN, VOID, WHITE } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import type { UiEvent } from '../input';
import { liftById, liftName, withTrackWeight, type Gear, type Program } from '../lift';
import {
  chooseProgram,
  gear,
  getSave,
  programById,
  saveWorkout,
  setTrackWeight,
  trackStates,
} from '../meta';
import {
  DIM,
  drawButton,
  drawSelectBar,
  hitTest,
  ITEM,
  MenuScene,
  sfx,
  type MenuItem,
} from '../ui';
import { backItem, drawHeader, HEADER_H, Scroller } from './common';
import { flow } from './flow';
import { weightSnap, type PadKey } from './numPad';
import {
  changedTracks,
  noteLines,
  stepWeight,
  weightRows,
  weightsByTrack,
  weightFloor,
  weightText,
  type WeightRow,
} from './programModel';

export interface StartWeightsData {
  /** The program being started (a built-in id or CUSTOM_ID). */
  program: string;
}

const NOTE_Y = HEADER_H + 6;
const TOP = NOTE_Y + 26;
const ROW = 26;
const ROW_H = 22;
const BTN = 26;
const START_H = 28;

/** The starting weight for every track of a program, then START (or SAVE on the current one). */
export class StartWeightsScene extends MenuScene {
  private readonly scroll = new Scroller();
  private program: Program | null = null;
  private current = false;
  private rows: WeightRow[] = [];
  private gear: Gear = gear();
  private rowTop = new Map<string, number>();
  private leaving = false;

  override enter(data?: unknown): void {
    const id = (data as StartWeightsData | undefined)?.program ?? '';
    this.program = programById(id);
    this.gear = gear();
    if (!this.program) {
      this.leaving = true;
      this.later(() => flow.programs());
      return;
    }
    this.current = getSave().progress.program === this.program.id;
    this.rows = weightRows(this.program, this.gear, this.current ? trackStates() : null);
  }

  protected layout(w: number, h: number): void {
    const items: MenuItem[] = [backItem()];
    this.rowTop.clear();
    const add = (id: string, x: number, top: number, width: number, height: number): MenuItem => {
      const it = this.button(id, x, 0, width, height);
      this.rowTop.set(id, top);
      items.push(it);
      return it;
    };
    let y = 0;
    this.rows.forEach((_, k) => {
      add(`r${k}`, 8, y, w - 112, ROW_H).adjustable = true;
      add(`m${k}`, w - 102, y, BTN, ROW_H);
      // The number between − and +: a tap opens the number pad.
      add(`n${k}`, w - 102 + BTN, y, 102 - 8 - 2 * BTN, ROW_H).adjustable = true;
      add(`p${k}`, w - 8 - BTN, y, BTN, ROW_H);
      y += ROW;
    });
    y += 6;
    add('start', 40, y, w - 80, START_H);
    y += START_H + 10;
    this.scroll.setContent(y, h - TOP);
    this.menu.setItems(items, this.menu.focused?.id ?? (this.rows.length > 0 ? 'r0' : 'start'));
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
      // The header and the note: only the back arrow can be tapped up here.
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
    if (!it || top === undefined) return;
    this.scroll.reveal(top, top + it.h, this.height - TOP);
    this.place();
  }

  private step(k: number, dir: number): void {
    const row = this.rows[k];
    if (!row) return;
    const next = stepWeight(row.weight, dir, row.lift, this.gear);
    if (next === row.weight) return;
    this.rows[k] = { ...row, weight: next };
    sfx('ui_move');
  }

  protected override adjust(it: MenuItem, dx: number): void {
    if (it.id.startsWith('r') || it.id.startsWith('n')) this.step(Number(it.id.slice(1)), dx);
  }

  /** The number pad for row `k`; its OK sets the row (START or SAVE still commits). */
  private openPad(k: number, key?: PadKey): void {
    const row = this.rows[k];
    if (this.leaving || !row) return;
    this.later(() =>
      flow.numPad({
        title: liftName(row.lift),
        value: row.weight,
        unit: this.gear.unit,
        min: weightFloor(row.lift, this.gear),
        snap: weightSnap(liftById(row.lift).equipment, this.gear),
        onDone: (n) => {
          const cur = this.rows[k];
          if (cur) this.rows[k] = { ...cur, weight: n };
        },
        key,
      }),
    );
  }

  /** The row `k` that the focused item belongs to (name, −, number or +), or -1. */
  private focusedRow(): number {
    const id = this.menu.focused?.id ?? '';
    return /^[rmnp]\d+$/.test(id) ? Number(id.slice(1)) : -1;
  }

  override onUi(e: UiEvent): void {
    const k = this.focusedRow();
    if (e.kind === 'char') {
      // Typing on a focused row opens the pad with that key already typed.
      if (e.ch !== 'back' && k >= 0) this.openPad(k, e.ch);
      return;
    }
    // Enter on the row opens the pad; a tap on its name still only focuses it (activate).
    if (e.kind === 'confirm' && this.menu.focused?.id === `r${k}`) {
      this.openPad(k);
      return;
    }
    super.onUi(e);
  }

  protected activate(it: MenuItem): void {
    if (this.leaving) return;
    const id = it.id;
    if (id === 'back') {
      this.back();
      return;
    }
    if (id.startsWith('n')) {
      this.openPad(Number(id.slice(1)));
      return;
    }
    if (id.startsWith('m') || id.startsWith('p')) {
      this.step(Number(id.slice(1)), id.startsWith('p') ? 1 : -1);
      return;
    }
    if (id === 'start') this.confirm();
  }

  private confirm(): void {
    const p = this.program;
    if (!p) return;
    sfx('ui_confirm');
    if (this.current) {
      this.saveWeights(p);
      this.leaving = true;
      this.later(() => flow.home());
      return;
    }
    const weights = weightsByTrack(this.rows);
    const go = (): void => {
      chooseProgram(p.id, weights);
      flow.home();
    };
    if (getSave().progress.workout) {
      this.later(() =>
        flow.confirm({
          title: 'SWITCH?',
          lines: ['THE WORKOUT IN PROGRESS', 'IS DROPPED. HISTORY STAYS.'],
          yes: 'SWITCH',
          no: 'CANCEL',
          danger: true,
          onYes: go,
        }),
      );
      return;
    }
    this.leaving = true;
    this.later(go);
  }

  /**
   * SAVE on the program already running changes only the weights: the day rotation, fail
   * counts, the 5/3/1 week and any workout in progress stay. The workout's sets on a changed
   * track are prescribed again from the new weight, marks kept, as the weight overlay does.
   */
  private saveWeights(p: Program): void {
    const changed = changedTracks(this.rows, trackStates());
    if (changed.length === 0) return;
    let w = getSave().progress.workout;
    for (const row of changed) {
      const state = setTrackWeight(row.track, row.weight);
      if (!state || !w || w.program !== p.id) continue;
      const lift = w.lifts.findIndex((l) => l.track === row.track);
      if (lift >= 0) w = withTrackWeight(w, p, lift, state, this.gear);
    }
    if (w && w.program === p.id) saveWorkout(w);
  }

  protected override back(): void {
    if (this.leaving) return;
    sfx('ui_back');
    this.leaving = true;
    this.later(() => flow.programs());
  }

  private drawStepper(r: Renderer, it: MenuItem, label: string): void {
    const p = this.pressed(it.id) ? 1 : 0;
    if (this.focused(it.id)) drawSelectBar(r, it.x, it.y + p, it.w, it.h, this.t);
    else {
      r.rect(it.x, it.y + p, it.w, it.h, CYAN.outline);
      r.rect(it.x + 1, it.y + 1 + p, it.w - 2, it.h - 2, CYAN.dark);
    }
    r.text(label, it.x + it.w / 2, it.y + p + 7, { align: 'center', color: WHITE });
  }

  protected draw(r: Renderer): void {
    const w = r.width;
    const ctx = r.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, TOP - 2, w, r.height - TOP + 2);
    ctx.clip();
    for (const it of this.menu.items) {
      if (it.id === 'back') continue;
      if (it.y > r.height || it.y + it.h < TOP - 2) continue;
      const o = { focused: this.focused(it.id), pressed: this.pressed(it.id), t: this.t };
      const id = it.id;
      if (id === 'start') {
        drawButton(r, it, this.current ? 'SAVE' : 'START', o);
        continue;
      }
      const k = Number(id.slice(1));
      const row = this.rows[k];
      if (!row) continue;
      if (id.startsWith('m')) this.drawStepper(r, it, '-');
      else if (id.startsWith('n')) {
        const p = o.pressed ? 1 : 0;
        if (o.focused) drawSelectBar(r, it.x, it.y + p, it.w, it.h, this.t);
        r.text(weightText(row.weight, row.lift, this.gear.unit), it.x + it.w / 2, it.y + p + 7, {
          align: 'center',
          color: o.focused || this.focused(`r${k}`) ? WHITE : ITEM,
        });
      } else if (id.startsWith('p')) this.drawStepper(r, it, '+');
      else drawButton(r, it, liftName(row.lift), { ...o, value: '', bare: true });
    }
    ctx.restore();
    if (this.scroll.max > 0) {
      const viewH = r.height - TOP;
      const barH = Math.max(12, Math.round((viewH * viewH) / (viewH + this.scroll.max)));
      const barY = TOP + Math.round(((viewH - barH) * this.scroll.y) / this.scroll.max);
      r.rect(w - 3, barY, 2, barH, VOID.haze);
    }
    drawHeader(r, 'START WEIGHTS', {
      focused: this.focused('back'),
      pressed: this.pressed('back'),
      t: this.t,
    });
    if (this.program) {
      const [a, b] = noteLines(this.program);
      r.text(a, w / 2, NOTE_Y, { align: 'center', color: DIM });
      r.text(b, w / 2, NOTE_Y + 10, { align: 'center', color: DIM });
    }
  }
}
