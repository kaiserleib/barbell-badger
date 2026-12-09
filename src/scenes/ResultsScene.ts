// After FINISH: Brick's verdict, the streak counting up, what changes next time, and HOME.
import { playSfx } from '../audio';
import { Brick } from '../coach';
import { measure } from '../gfx/font';
import { PINK } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import type { Finished } from '../meta';
import {
  BANDS_GOLD,
  DIM,
  drawBigText,
  drawButton,
  ITEM,
  MenuScene,
  sfx,
  type MenuItem,
} from '../ui';
import { drawHeader } from './common';
import { flow } from './flow';
import {
  changeLines,
  deloadLift,
  streakShown,
  timeString,
  verdict,
  type ChangeLine,
  type Verdict,
} from './resultsModel';

const BRICK_X = 48;
const BRICK_Y = 134;
const BUBBLE = { x: 90, y: 46, w: 142, h: 42 } as const;
/** The streak sits under the bubble, beside Brick. */
const STREAK_CX = 161;
const STREAK_Y = 94;
const COUNT_DELAY = 0.3;
const COUNT_DUR = 0.8;
const DELOAD_AFTER = 2;
const LIST_Y = 150;
const LINE_H = 12;
const LEFT = 16;
const RIGHT = 224;

export class ResultsScene extends MenuScene {
  private data: Finished | null = null;
  private brick = new Brick();
  private v: Verdict | null = null;
  private lines: ChangeLine[] = [];
  private deload: string | null = null;
  private time = '';
  /** When the verdict finished typing (scene time), or -1. */
  private typedAt = -1;
  private deloadSaid = false;
  private cheered = false;
  private leaving = false;

  override enter(data?: unknown): void {
    this.t = 0;
    this.brick = new Brick();
    this.typedAt = -1;
    this.deloadSaid = false;
    this.cheered = false;
    this.leaving = false;
    this.data = (data as Finished | undefined) ?? null;
    this.v = null;
    this.lines = [];
    this.deload = null;
    const f = this.data;
    if (!f) return;
    this.v = verdict(f);
    this.lines = changeLines(f.entry);
    this.deload = deloadLift(this.lines);
    this.time = timeString(f.started, f.entry.at);
    this.brick.base = this.v.base;
    this.brick.say(this.v.mood, { n: this.v.n }, this.v.pose, this.v.poseFor);
  }

  protected layout(w: number, h: number): void {
    this.menu.setItems([this.button('home', (w - 160) / 2, h - 44, 160, 28)], 'home');
  }

  protected activate(it: MenuItem): void {
    if (it.id !== 'home' || this.leaving) return;
    sfx('ui_confirm');
    this.leave();
  }

  protected override back(): void {
    if (this.leaving) return;
    sfx('ui_back');
    this.leave();
  }

  private leave(): void {
    this.leaving = true;
    this.later(() => flow.home());
  }

  protected override tick(dt: number): void {
    this.brick.update(dt);
    const v = this.v;
    if (!v) return;
    if (!this.cheered && v.cheer && this.t >= COUNT_DELAY + COUNT_DUR) {
      this.cheered = true;
      playSfx('cheer');
    }
    if (this.typedAt < 0 && !this.brick.typing) this.typedAt = this.t;
    if (this.deload && !this.deloadSaid && this.typedAt >= 0) {
      if (this.t - this.typedAt >= DELOAD_AFTER) {
        this.deloadSaid = true;
        this.brick.say('deload', { lift: this.deload });
      }
    }
  }

  /** How many change lines fit above the time line (one row kept for "+N MORE"). */
  private shownLines(h: number): number {
    const room = Math.floor((h - 66 - (LIST_Y + 14)) / LINE_H);
    if (this.lines.length <= room) return this.lines.length;
    return Math.max(0, room - 1);
  }

  protected draw(r: Renderer): void {
    const w = r.width;
    const h = r.height;
    drawHeader(r, 'DONE!');
    this.brick.draw(r, BRICK_X, BRICK_Y, 2);
    this.brick.drawBubble(r, BUBBLE.x, BUBBLE.y, BUBBLE.w, BUBBLE.h, 'left', 20);

    const f = this.data;
    if (f) {
      r.text('STREAK', STREAK_CX, STREAK_Y, { align: 'center', color: DIM });
      const n = streakShown(f.before.streak, f.after.streak, this.t - COUNT_DELAY, COUNT_DUR);
      drawBigText(r, String(n), STREAK_CX, STREAK_Y + 11, 3, BANDS_GOLD);
      const counted = this.t >= COUNT_DELAY + COUNT_DUR;
      if (f.milestone > 0 && counted && Math.floor(this.t * 4) % 2 === 0)
        r.text('NEW MILESTONE!', STREAK_CX, STREAK_Y + 40, { align: 'center', color: PINK.base });

      r.text('NEXT TIME', LEFT, LIST_Y, { color: DIM });
      const shown = this.shownLines(h);
      let y = LIST_Y + 14;
      for (let i = 0; i < shown; i++) {
        const l = this.lines[i];
        if (!l) continue;
        r.text(l.name, LEFT, y, { color: l.kind === 'skip' ? DIM : ITEM });
        r.text(l.value, RIGHT, y, { align: 'right', color: l.color });
        // The difference sits between the name and the numbers when there is room for it.
        if (l.delta) {
          const dx = RIGHT - measure(l.value) - 8;
          if (dx - measure(l.delta) > LEFT + measure(l.name) + 6)
            r.text(l.delta, dx, y, { align: 'right', color: l.color });
        }
        y += LINE_H;
      }
      if (shown < this.lines.length)
        r.text(`+${this.lines.length - shown} MORE`, LEFT, y, { color: DIM });
      if (this.lines.length === 0) r.text('NO CHANGES', LEFT, y, { color: DIM });

      r.text(this.time, w / 2, h - 60, { align: 'center', color: DIM });
    }

    for (const it of this.menu.items)
      drawButton(r, it, 'HOME', {
        focused: this.focused(it.id),
        pressed: this.pressed(it.id),
        t: this.t,
      });
  }
}
