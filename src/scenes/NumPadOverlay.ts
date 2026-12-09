// A number pad over the screen that opened it, so a weight is typed (2 2 5 OK) rather than
// stepped there with +5 thirty-six times. Drawn in pixels like every other panel: a native
// <input> would zoom the page on iOS and wouldn't match the canvas.
import type { ScenePointer } from '../engine/scene';
import { measure } from '../gfx/font';
import { STEEL, VIOLET, VOID } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import type { UiEvent } from '../input';
import {
  BANDS_CYAN,
  BANDS_GOLD,
  bigTextWidth,
  dim,
  DIM,
  drawBigText,
  drawButton,
  drawPanel,
  ITEM,
  MenuScene,
  sfx,
  type MenuItem,
} from '../ui';
import { flow } from './flow';
import {
  padOpen,
  padPress,
  padShown,
  padValue,
  snapNote,
  type PadKey,
  type PadState,
} from './numPad';

export interface NumPadData {
  /** The lift's name. */
  title: string;
  value: number;
  /** 'lb' or 'kg', shown beside the value. */
  unit: string;
  /** The floor (the bar on a barbell): a number under it reads "BAR IS 45". */
  min: number;
  /** The weight a typed number will actually be. */
  snap: (n: number) => number;
  /** Gets `snap(typed)` on OK, after the pad has closed. */
  onDone: (n: number) => void;
  /** A key already typed: the pad was opened by typing on the row. */
  key?: PadKey;
}

/** Item id → key, in the order the grid lays them out. */
const KEYS: readonly (readonly [string, PadKey, string])[] = [
  ['k1', '1', '1'],
  ['k2', '2', '2'],
  ['k3', '3', '3'],
  ['k4', '4', '4'],
  ['k5', '5', '5'],
  ['k6', '6', '6'],
  ['k7', '7', '7'],
  ['k8', '8', '8'],
  ['k9', '9', '9'],
  ['kdot', '.', '.'],
  ['k0', '0', '0'],
  // The bitmap font has no ⌫; the left arrow reads as backspace on a pad.
  ['kback', 'back', '←'],
];
/** The empty value's placeholder 0: grey, so it doesn't read as a weight. */
const BANDS_DIM: readonly string[] = [STEEL.light, STEEL.base, STEEL.base, STEEL.dark];
const KEY_OF = new Map(KEYS.map(([id, key]) => [id, key]));
const LABEL_OF = new Map(KEYS.map(([id, , label]) => [id, label]));

const PANEL_X = 12;
const PANEL_W = 216;
const KEY_W = 60;
const KEY_H = 28;
const GAP = 4;
const GRID_Y = 68;
const ACT_H = 24;
/** Title, value and note above the grid, four rows of keys, OK/CANCEL, margins. */
const PANEL_H = GRID_Y + 4 * KEY_H + 3 * GAP + 8 + ACT_H + 10;

export class NumPadOverlay extends MenuScene {
  private data: NumPadData | null = null;
  private pad: PadState = { text: '', fresh: false };
  private boxY = 0;
  private closing = false;
  /** A press that started outside the panel: lifting it there too closes the pad. */
  private outside = -1;

  constructor() {
    super();
    this.backdrop = false;
  }

  override enter(data?: unknown): void {
    const d = data as NumPadData | undefined;
    if (!d) {
      this.closing = true;
      this.later(() => flow.closeOverlay());
      return;
    }
    this.data = d;
    this.pad = padOpen(d.value, d.key);
  }

  protected layout(w: number, h: number): void {
    this.boxY = Math.max(2, Math.floor((h - PANEL_H) / 2));
    const gridW = 3 * KEY_W + 2 * GAP;
    const x0 = Math.floor((w - gridW) / 2);
    const y0 = this.boxY + GRID_Y;
    const items: MenuItem[] = KEYS.map(([id], i) =>
      this.button(
        id,
        x0 + (i % 3) * (KEY_W + GAP),
        y0 + Math.floor(i / 3) * (KEY_H + GAP),
        KEY_W,
        KEY_H,
      ),
    );
    const ay = y0 + 4 * KEY_H + 3 * GAP + 8;
    const half = (gridW - 6) / 2;
    items.push(this.button('ok', x0, ay, half, ACT_H));
    items.push(this.button('cancel', x0 + half + 6, ay, half, ACT_H));
    // Enter is OK from the start: a keyboard user types the digits and presses it.
    this.menu.setItems(items, this.menu.focused?.id ?? 'ok');
  }

  private canOk(): boolean {
    return padValue(this.pad) !== null;
  }

  private press(key: PadKey): void {
    const next = padPress(this.pad, key);
    this.pad = next;
    sfx('ui_move');
  }

  private ok(): void {
    const d = this.data;
    const n = padValue(this.pad);
    if (!d || n === null) return;
    sfx('ui_confirm');
    this.closing = true;
    const v = d.snap(n);
    this.later(() => {
      flow.closeOverlay();
      d.onDone(v);
    });
  }

  override onUi(e: UiEvent): void {
    if (this.closing) return;
    if (e.kind === 'char') {
      this.press(e.ch);
      // Typing then Enter means OK, wherever arrows or the mouse left the focus.
      this.menu.focusId('ok');
      return;
    }
    super.onUi(e);
  }

  override onPointer(e: ScenePointer): void {
    if (this.closing) return;
    const inPanel =
      e.x >= PANEL_X && e.x < PANEL_X + PANEL_W && e.y >= this.boxY && e.y < this.boxY + PANEL_H;
    if (e.type === 'down' && !inPanel) {
      this.outside = e.id;
      return;
    }
    if (e.id === this.outside && (e.type === 'up' || e.type === 'cancel')) {
      this.outside = -1;
      if (e.type === 'up' && !inPanel) this.back();
      return;
    }
    if (e.id === this.outside) return;
    super.onPointer(e);
  }

  protected activate(it: MenuItem): void {
    if (this.closing) return;
    const key = KEY_OF.get(it.id);
    if (key !== undefined) this.press(key);
    else if (it.id === 'ok') this.ok();
    else if (it.id === 'cancel') this.back();
  }

  protected override back(): void {
    if (this.closing) return;
    sfx('ui_back');
    this.closing = true;
    this.later(() => flow.closeOverlay());
  }

  protected draw(r: Renderer): void {
    dim(r, 0.6);
    const d = this.data;
    if (!d) return;
    const cx = PANEL_X + PANEL_W / 2;
    const y = this.boxY;
    drawPanel(r, PANEL_X, y, PANEL_W, PANEL_H, VIOLET);
    const scale = bigTextWidth(d.title, 2) <= PANEL_W - 16 ? 2 : 1;
    drawBigText(r, d.title, cx, y + (scale === 2 ? 8 : 12), scale, BANDS_CYAN);

    const shown = padShown(this.pad);
    const unit = d.unit.toUpperCase();
    const nw = bigTextWidth(shown.text, 3);
    const total = nw + 4 + measure(unit);
    const x0 = cx - total / 2;
    // Selected (fresh) shows as a bar behind the number, as a selected field would.
    if (this.pad.fresh && !shown.empty) r.rect(x0 - 3, y + 27, nw + 6, 25, VOID.grid);
    drawBigText(r, shown.text, x0 + nw / 2, y + 29, 3, shown.empty ? BANDS_DIM : BANDS_GOLD);
    r.text(unit, x0 + nw + 4, y + 42, { color: ITEM });

    const n = padValue(this.pad);
    const note = n === null ? '' : snapNote(n, d.snap(n), d.min);
    if (note) r.text(note, cx, y + 56, { align: 'center', color: DIM, font: 'small' });

    const ok = this.canOk();
    for (const it of this.menu.items) {
      const o = { focused: this.focused(it.id), pressed: this.pressed(it.id), t: this.t };
      if (it.id === 'ok') drawButton(r, it, 'OK', { ...o, disabled: !ok });
      else if (it.id === 'cancel') drawButton(r, it, 'CANCEL', o);
      else drawButton(r, it, LABEL_OF.get(it.id) ?? '', o);
    }
  }
}
