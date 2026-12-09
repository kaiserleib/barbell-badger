import type { ScenePointer } from '../engine/scene';
import { VOID, WHITE } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { CUSTOM_ID } from '../lift';
import { currentProgram, getSave } from '../meta';
import {
  DIM,
  drawButton,
  drawSelectBar,
  GOLD,
  hitTest,
  ITEM,
  MenuScene,
  sfx,
  TEXT,
  type MenuItem,
} from '../ui';
import { backItem, drawHeader, HEADER_H, Scroller } from './common';
import { flow } from './flow';
import { programCards, type ProgramCard } from './programModel';

const TOP = HEADER_H + 6;
const CARD_W = 216;
const CARD_H = 48;
const CARD_GAP = 6;
const WEIGHTS_H = 24;

/** The program list: every built-in, then CUSTOM, and CHANGE WEIGHTS for the one being run. */
export class ProgramScene extends MenuScene {
  private readonly scroll = new Scroller();
  private cards: ProgramCard[] = [];
  private rowTop = new Map<string, number>();
  private leaving = false;

  override enter(): void {
    const s = getSave();
    this.cards = programCards(s.progress.custom, s.progress.program);
  }

  protected layout(w: number, h: number): void {
    const items: MenuItem[] = [backItem()];
    this.rowTop.clear();
    const x = Math.floor((w - CARD_W) / 2);
    let y = 0;
    for (const c of this.cards) {
      items.push(this.button(c.item, x, 0, CARD_W, CARD_H));
      this.rowTop.set(c.item, y);
      y += CARD_H + CARD_GAP;
    }
    if (currentProgram()) {
      y += 4;
      items.push(this.button('weights', 40, 0, w - 80, WEIGHTS_H));
      this.rowTop.set('weights', y);
      y += WEIGHTS_H + CARD_GAP;
    }
    y += 4;
    this.scroll.setContent(y, h - TOP);
    const current = this.cards.find((c) => c.current)?.item;
    this.menu.setItems(items, this.menu.focused?.id ?? current ?? this.cards[0]?.item);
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
      // Only the back arrow lives up here; cards scrolled under the header can't be tapped.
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

  protected activate(it: MenuItem): void {
    if (this.leaving) return;
    if (it.id === 'back') {
      this.back();
      return;
    }
    let to: (() => void) | null = null;
    if (it.id === CUSTOM_ID) to = () => flow.custom();
    else if (it.id === 'weights') {
      const p = currentProgram();
      if (p) to = () => flow.startWeights({ program: p.id });
    } else {
      const c = this.cards.find((x) => x.item === it.id);
      if (c) to = () => flow.startWeights({ program: c.program });
    }
    if (!to) return;
    sfx('ui_confirm');
    this.leaving = true;
    this.later(to);
  }

  protected override back(): void {
    if (this.leaving) return;
    sfx('ui_back');
    this.leaving = true;
    this.later(() => flow.home());
  }

  private drawCard(r: Renderer, it: MenuItem, c: ProgramCard): void {
    const focused = this.focused(it.id);
    const p = this.pressed(it.id) ? 1 : 0;
    const y = it.y + p;
    if (focused) drawSelectBar(r, it.x, y, it.w, it.h, this.t);
    else {
      r.ctx.globalAlpha = 0.55;
      r.rect(it.x + 1, y, it.w - 2, it.h, VOID.void);
      r.ctx.globalAlpha = 1;
      r.rect(it.x + 2, y + it.h - 1, it.w - 4, 1, c.current ? GOLD : VOID.grid);
    }
    const left = it.x + 8;
    const right = it.x + it.w - 8;
    r.text(c.name, left, y + 6, { color: focused ? WHITE : ITEM });
    r.text(`${c.perWeek}× A WEEK`, right, y + 6, {
      align: 'right',
      color: focused ? WHITE : DIM,
      font: 'small',
    });
    if (c.current) {
      r.text('CURRENT', right, y + 14, {
        align: 'right',
        color: focused ? WHITE : GOLD,
        font: 'small',
      });
    }
    const blurb = focused ? TEXT : DIM;
    r.text(c.blurb[0], left, y + 21, { color: blurb });
    r.text(c.blurb[1], left, y + 32, { color: blurb });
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
      if (it.id === 'weights') {
        drawButton(r, it, 'CHANGE WEIGHTS', {
          focused: this.focused(it.id),
          pressed: this.pressed(it.id),
          t: this.t,
        });
        continue;
      }
      const c = this.cards.find((x) => x.item === it.id);
      if (c) this.drawCard(r, it, c);
    }
    ctx.restore();
    if (this.scroll.max > 0) {
      const viewH = r.height - TOP;
      const barH = Math.max(12, Math.round((viewH * viewH) / (viewH + this.scroll.max)));
      const barY = TOP + Math.round(((viewH - barH) * this.scroll.y) / this.scroll.max);
      r.rect(w - 3, barY, 2, barH, VOID.haze);
    }
    drawHeader(r, 'PROGRAM', {
      focused: this.focused('back'),
      pressed: this.pressed('back'),
      t: this.t,
    });
  }
}
