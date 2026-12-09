// STUB (T00): T05 replaces this. It routes and draws its header so the app runs end to end.
import type { Renderer } from '../gfx/renderer';
import { DIM, MenuScene, sfx, type MenuItem } from '../ui';
import { backItem, drawHeader } from './common';
import { flow } from './flow';

export interface StartWeightsData {
  /** The program being started (a built-in id or CUSTOM_ID). */
  program: string;
}

export class StartWeightsScene extends MenuScene {
  override enter(_data?: unknown): void {}

  protected layout(_w: number, _h: number): void {
    this.menu.setItems([backItem()]);
  }

  protected activate(_it: MenuItem): void {
    this.back();
  }

  protected override back(): void {
    sfx('ui_back');
    this.later(() => flow.programs());
  }

  protected draw(r: Renderer): void {
    drawHeader(r, 'START WEIGHTS', {
      focused: this.focused('back'),
      pressed: this.pressed('back'),
      t: this.t,
    });
    r.text('COMING IN T05', r.width / 2, 80, { align: 'center', color: DIM });
  }
}
