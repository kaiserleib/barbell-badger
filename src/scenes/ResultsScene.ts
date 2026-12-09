// STUB (T00): T04 replaces this. It routes and draws its header so the app runs end to end.
import type { Renderer } from '../gfx/renderer';
import { DIM, MenuScene, sfx, type MenuItem } from '../ui';
import { backItem, drawHeader } from './common';
import { flow } from './flow';

export class ResultsScene extends MenuScene {
  override enter(_data?: unknown): void {}

  protected layout(_w: number, _h: number): void {
    this.menu.setItems([backItem()]);
  }

  protected activate(_it: MenuItem): void {
    this.back();
  }

  protected override back(): void {
    sfx('ui_back');
    this.later(() => flow.home());
  }

  protected draw(r: Renderer): void {
    drawHeader(r, 'DONE', {
      focused: this.focused('back'),
      pressed: this.pressed('back'),
      t: this.t,
    });
    r.text('COMING IN T04', r.width / 2, 80, { align: 'center', color: DIM });
  }
}
