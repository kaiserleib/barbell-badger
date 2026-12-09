// STUB (T00): T03 replaces this. It routes and draws its header so the app runs end to end.
import type { Renderer } from '../gfx/renderer';
import { DIM, MenuScene, sfx, type MenuItem } from '../ui';
import { backItem, drawHeader } from './common';
import { flow } from './flow';

export interface WeightData {
  /** Index into the workout in progress's `lifts`. */
  lift: number;
}

export class WeightOverlay extends MenuScene {
  override enter(_data?: unknown): void {}

  protected layout(_w: number, _h: number): void {
    this.menu.setItems([backItem()]);
  }

  protected activate(_it: MenuItem): void {
    this.back();
  }

  protected override back(): void {
    sfx('ui_back');
    this.later(() => flow.closeOverlay());
  }

  protected draw(r: Renderer): void {
    drawHeader(r, 'WEIGHT', {
      focused: this.focused('back'),
      pressed: this.pressed('back'),
      t: this.t,
    });
    r.text('COMING IN T03', r.width / 2, 80, { align: 'center', color: DIM });
  }
}
