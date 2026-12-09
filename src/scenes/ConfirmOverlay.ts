import { PINK, VIOLET } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import {
  BANDS_PINK,
  dim,
  DIM,
  drawBigText,
  drawButton,
  drawPanel,
  MenuScene,
  sfx,
  type MenuItem,
} from '../ui';
import { flow } from './flow';

export interface ConfirmData {
  title: string;
  /** Up to three short lines under the title. */
  lines: readonly string[];
  yes: string;
  no: string;
  /** Runs after the overlay closes. */
  onYes: () => void;
  /** The yes button is drawn in pink (deletes, discards). */
  danger?: boolean;
}

/** A yes/no question over the current screen. Focus starts on the safe answer. */
export class ConfirmOverlay extends MenuScene {
  private data: ConfirmData = { title: '', lines: [], yes: 'YES', no: 'NO', onYes: () => {} };
  private boxY = 0;
  private boxH = 0;
  private closing = false;

  constructor() {
    super();
    this.backdrop = false;
  }

  override enter(data?: unknown): void {
    if (data) this.data = data as ConfirmData;
  }

  protected layout(w: number, h: number): void {
    this.boxH = 44 + this.data.lines.length * 11 + 62;
    this.boxY = Math.floor((h - this.boxH) / 2);
    const y = this.boxY + 40 + this.data.lines.length * 11;
    this.menu.setItems(
      [this.button('no', 36, y, w - 72, 22), this.button('yes', 36, y + 28, w - 72, 22)],
      'no',
    );
  }

  protected activate(it: MenuItem): void {
    if (this.closing) return;
    if (it.id === 'no') {
      this.back();
      return;
    }
    sfx('ui_confirm');
    this.closing = true;
    const fn = this.data.onYes;
    this.later(() => {
      flow.closeOverlay();
      fn();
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
    drawPanel(r, 20, this.boxY, w - 40, this.boxH, this.data.danger ? PINK : VIOLET);
    drawBigText(
      r,
      this.data.title,
      w / 2,
      this.boxY + 10,
      this.data.title.length > 10 ? 1 : 2,
      BANDS_PINK,
    );
    this.data.lines.forEach((l, i) =>
      r.text(l, w / 2, this.boxY + 32 + i * 11, { align: 'center', color: DIM }),
    );
    for (const it of this.menu.items) {
      const o = { focused: this.focused(it.id), pressed: this.pressed(it.id), t: this.t };
      if (it.id === 'yes')
        drawButton(r, it, this.data.yes, {
          ...o,
          color: this.data.danger && !o.focused ? PINK.light : undefined,
        });
      else drawButton(r, it, this.data.no, o);
    }
  }
}
