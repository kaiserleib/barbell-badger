// STUB (T00): T01 replaces this with Brick, the streak and the next workout. For now it is a
// plain menu so every screen can be reached.
import type { Renderer } from '../gfx/renderer';
import { currentProgram } from '../meta';
import { DIM, drawButton, MenuScene, sfx, type MenuItem } from '../ui';
import { drawHeader } from './common';
import { flow } from './flow';

const LABELS: Readonly<Record<string, string>> = {
  start: 'START',
  history: 'HISTORY',
  programs: 'PROGRAM',
  settings: 'SETTINGS',
};

export class HomeScene extends MenuScene {
  protected layout(w: number, _h: number): void {
    this.menu.setItems(
      Object.keys(LABELS).map((id, i) => this.button(id, (w - 140) / 2, 90 + i * 30, 140, 24)),
    );
  }

  protected activate(it: MenuItem): void {
    sfx('ui_confirm');
    if (it.id === 'start') this.later(() => (currentProgram() ? flow.workout() : flow.programs()));
    else if (it.id === 'history') this.later(() => flow.history());
    else if (it.id === 'programs') this.later(() => flow.programs());
    else this.later(() => flow.settings());
  }

  protected draw(r: Renderer): void {
    drawHeader(r, 'BARBELL BADGER');
    r.text('COMING IN T01', r.width / 2, 60, { align: 'center', color: DIM });
    for (const it of this.menu.items)
      drawButton(r, it, LABELS[it.id] ?? it.id, {
        focused: this.focused(it.id),
        pressed: this.pressed(it.id),
        t: this.t,
      });
  }
}
