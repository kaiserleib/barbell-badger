// Changes one lift's weight mid-workout, for today or from now on, and shows the plates.
import { measure } from '../gfx/font';
import { PINK, VIOLET } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import type { UiEvent } from '../input';
import {
  fmtWeight,
  liftById,
  stepFor,
  trackOf,
  withTrackWeight,
  type Equipment,
  type Gear,
  type Slot,
  type TrackState,
} from '../lift';
import { currentProgram, gear, getSave, saveWorkout, setTrackWeight, trackStates } from '../meta';
import {
  BANDS_CYAN,
  BANDS_GOLD,
  bigTextWidth,
  dim,
  DIM,
  drawBigText,
  drawButton,
  drawPanel,
  drawSelectBar,
  ITEM,
  MenuScene,
  sfx,
  TEXT,
  textY,
  type MenuItem,
} from '../ui';
import { flow } from './flow';
import { weightSnap, type PadKey } from './numPad';
import {
  basisLabel,
  deltaFor,
  floorFor,
  MAX_PLATE_LINES,
  plateLines,
  setsFrom,
  setWeights,
  startValue,
  stepWeight,
  type StepId,
} from './weightModel';

export interface WeightData {
  /** Index into the workout in progress's `lifts`. */
  lift: number;
}

/** Everything the overlay needs about the lift, read once when it opens. */
export interface WeightContext {
  lift: number;
  name: string;
  equipment: Equipment;
  track: string;
  slot: Slot;
  basis: string;
  state: TrackState;
  gear: Gear;
  /** The value the overlay opens on. */
  start: number;
  floor: number;
}

/** The context for `workout.lifts[lift]`, or null when there is no such lift in progress. */
export function weightContext(lift: number): WeightContext | null {
  const w = getSave().progress.workout;
  const p = currentProgram();
  const l = w?.lifts[lift];
  if (!w || !p || !l || w.program !== p.id) return null;
  const slot = p.days[w.day]?.slots[l.slot];
  const state = trackStates()[l.track];
  if (!slot || !state) return null;
  const g = gear();
  const info = liftById(l.lift);
  return {
    lift,
    name: info.name,
    equipment: info.equipment,
    track: l.track,
    slot,
    basis: basisLabel(trackOf(p, slot)?.basis, info.equipment),
    state,
    gear: g,
    start: startValue(slot, state, l.sets, g),
    floor: floorFor(info.equipment, g.bar),
  };
}

/**
 * Re-prescribes every lift on the track from `value`, keeping the marks, and saves the
 * workout. `always` also stores the track's weight (rounded by `setTrackWeight`).
 */
export function applyWeight(lift: number, value: number, always: boolean): boolean {
  const w = getSave().progress.workout;
  const p = currentProgram();
  const l = w?.lifts[lift];
  if (!w || !p || !l || w.program !== p.id) return false;
  let state: TrackState | null;
  if (always) {
    state = setTrackWeight(l.track, value);
  } else {
    const kept = trackStates()[l.track];
    state = kept ? { ...kept, weight: value } : null;
  }
  if (!state) return false;
  saveWorkout(withTrackWeight(w, p, lift, state, gear()));
  return true;
}

const STEPS: readonly StepId[] = ['minus10', 'minus', 'plus', 'plus10'];
const PANEL_X = 12;
const PANEL_W = 216;
const LINE = 11;

export class WeightOverlay extends MenuScene {
  private ctx: WeightContext | null = null;
  private value = 0;
  private boxY = 0;
  private boxH = 0;
  private platesY = 0;
  /** Plate rows reserved, so the buttons under them don't move as the value changes. */
  private plateRows = 0;
  private closing = false;

  constructor() {
    super();
    this.backdrop = false;
  }

  override enter(data?: unknown): void {
    const d = data as WeightData | undefined;
    this.ctx = d ? weightContext(d.lift) : null;
    if (!this.ctx) {
      // Nothing to edit (no workout, or a stale index): don't strand the user on an empty panel.
      this.closing = true;
      this.later(() => flow.closeOverlay());
      return;
    }
    this.value = this.ctx.start;
    const sets = setsFrom(this.ctx.slot, this.ctx.state, this.value, this.ctx.gear).length;
    this.plateRows =
      this.ctx.equipment === 'barbell'
        ? Math.min(sets, MAX_PLATE_LINES) + (sets > MAX_PLATE_LINES ? 1 : 0)
        : 0;
  }

  protected layout(w: number, h: number): void {
    const platesH = this.plateRows > 0 ? 12 + this.plateRows * LINE + 4 : 0;
    this.boxH = 108 + platesH + 28 + 22 + 10;
    this.boxY = Math.max(2, Math.floor((h - this.boxH) / 2));
    const y = this.boxY;
    this.platesY = y + 108;
    const value = this.button('value', PANEL_X + 8, y + 40, PANEL_W - 16, 30);
    value.adjustable = true;
    const items: MenuItem[] = [value];
    STEPS.forEach((id, i) => items.push(this.button(id, PANEL_X + 8 + i * 52, y + 76, 44, 24)));
    const ay = this.platesY + platesH;
    const half = (PANEL_W - 16 - 6) / 2;
    items.push(this.button('today', PANEL_X + 8, ay, half, 22));
    items.push(this.button('always', PANEL_X + 8 + half + 6, ay, half, 22));
    items.push(this.button('cancel', w / 2 - 50, ay + 28, 100, 22));
    this.menu.setItems(items, this.menu.focused?.id ?? 'value');
  }

  private step(delta: number): void {
    const c = this.ctx;
    if (!c) return;
    const next = stepWeight(this.value, delta, stepFor(c.gear.smallest), c.floor);
    if (next === this.value) return;
    this.value = next;
    sfx('ui_move');
  }

  protected override adjust(it: MenuItem, dx: number): void {
    if (it.id === 'value' && this.ctx) {
      this.step(deltaFor(dx > 0 ? 'plus' : 'minus', this.ctx.gear));
    }
  }

  /** The number pad for the value; its OK sets the value here (TODAY ONLY or FROM NOW ON still commits). */
  private openPad(key?: PadKey): void {
    const c = this.ctx;
    if (this.closing || !c) return;
    this.later(() =>
      flow.numPad({
        title: c.name,
        value: this.value,
        unit: c.gear.unit,
        min: c.floor,
        snap: weightSnap(c.equipment, c.gear),
        onDone: (n) => (this.value = n),
        key,
      }),
    );
  }

  override onUi(e: UiEvent): void {
    // Typing on the focused value opens the pad with that key already typed.
    if (e.kind === 'char') {
      if (e.ch !== 'back' && this.focused('value')) this.openPad(e.ch);
      return;
    }
    super.onUi(e);
  }

  protected activate(it: MenuItem): void {
    const c = this.ctx;
    if (this.closing || !c) return;
    const id = it.id;
    if (id === 'value') {
      this.openPad();
      return;
    }
    if ((STEPS as readonly string[]).includes(id)) {
      this.step(deltaFor(id as StepId, c.gear));
      return;
    }
    if (id === 'today' || id === 'always') {
      sfx('ui_confirm');
      applyWeight(c.lift, this.value, id === 'always');
      this.closing = true;
      this.later(() => flow.closeOverlay());
      return;
    }
    if (id === 'cancel') this.back();
  }

  protected override back(): void {
    if (this.closing) return;
    sfx('ui_back');
    this.closing = true;
    this.later(() => flow.closeOverlay());
  }

  protected draw(r: Renderer): void {
    dim(r, 0.6);
    const c = this.ctx;
    if (!c) return;
    const cx = PANEL_X + PANEL_W / 2;
    const y = this.boxY;
    drawPanel(r, PANEL_X, y, PANEL_W, this.boxH, VIOLET);
    const scale = bigTextWidth(c.name, 2) <= PANEL_W - 16 ? 2 : 1;
    drawBigText(r, c.name, cx, y + (scale === 2 ? 8 : 12), scale, BANDS_CYAN);
    r.text(c.basis, cx, y + 28, { align: 'center', color: DIM });

    for (const it of this.menu.items) {
      const o = { focused: this.focused(it.id), pressed: this.pressed(it.id), t: this.t };
      if (it.id === 'value') this.drawValue(r, it, o.focused, o.pressed);
      else drawButton(r, it, this.label(it.id, c.gear), o);
    }

    if (this.plateRows === 0) return;
    const weights = setWeights(c.slot, c.state, this.value, c.gear);
    const { lines, more } = plateLines(weights, c.equipment, c.gear);
    const left = PANEL_X + 12;
    const right = PANEL_X + PANEL_W - 12;
    let ly = this.platesY;
    r.text('PLATES PER SIDE', left, ly, { color: DIM, font: 'small' });
    ly += 12;
    for (const line of lines) {
      r.text(line.text, left, ly, { color: TEXT });
      if (line.rest > 0) {
        r.text(`+${fmtWeight(line.rest)} OFF`, right, ly, { align: 'right', color: PINK.light });
      }
      ly += LINE;
    }
    if (more > 0) r.text(`+${more} MORE`, left, ly, { color: DIM });
  }

  private label(id: string, g: Gear): string {
    switch (id) {
      case 'today':
        return 'TODAY ONLY';
      case 'always':
        return 'FROM NOW ON';
      case 'cancel':
        return 'CANCEL';
      default: {
        const d = deltaFor(id as StepId, g);
        return `${d > 0 ? '+' : '-'}${fmtWeight(Math.abs(d))}`;
      }
    }
  }

  private drawValue(r: Renderer, it: MenuItem, focused: boolean, pressed: boolean): void {
    const c = this.ctx;
    if (!c) return;
    const p = pressed ? 1 : 0;
    if (focused) drawSelectBar(r, it.x, it.y + p, it.w, it.h, this.t);
    const num = fmtWeight(this.value);
    const unit = c.gear.unit.toUpperCase();
    const nw = bigTextWidth(num, 3);
    const total = nw + 4 + measure(unit);
    const x0 = it.x + it.w / 2 - total / 2;
    drawBigText(r, num, x0 + nw / 2, it.y + p + 3, 3, BANDS_GOLD);
    r.text(unit, x0 + nw + 4, textY(it.y + p, it.h) + 6, { color: focused ? TEXT : ITEM });
  }
}
