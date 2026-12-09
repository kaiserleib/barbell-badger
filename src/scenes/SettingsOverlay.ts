import type { ScenePointer } from '../engine/scene';
import { PINK, VIOLET, VOID } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { fmtWeight } from '../lift';
import { getSettings, setUnit, updateSettings } from '../meta';
import { openExternal, platform } from '../platform';
import {
  BANDS_CYAN,
  BANDS_PINK,
  dim,
  drawBigText,
  drawButton,
  drawPanel,
  drawPipRow,
  eraseProgress,
  gymStep,
  MenuScene,
  pipCount,
  pipRect,
  pipTotal,
  PRIVACY_URL,
  restDef,
  sfx,
  sliderDef,
  snapSetting,
  stepSetting,
  type MenuItem,
  type SliderDef,
} from '../ui';
import { clock, Scroller } from './common';
import { flow } from './flow';

const ROW = 26;
/** Panel top to the first row: room for the title. */
const HEAD = 34;

type Kind = 'slider' | 'adjustable' | 'button';

const ROWS: readonly [string, Kind][] = [
  ['unit', 'adjustable'],
  ['bar', 'adjustable'],
  ['smallest', 'adjustable'],
  ['restEasy', 'adjustable'],
  ['restHard', 'adjustable'],
  ['restFail', 'adjustable'],
  ['musicVolume', 'slider'],
  ['sfxVolume', 'slider'],
  ['haptics', 'adjustable'],
  ['privacy', 'button'],
  ['reset', 'button'],
];

/** Rows (and DONE) under the title: the last row, a gap, DONE and a margin. */
const CONTENT_H = ROWS.length * ROW + 36;

/**
 * The gym and the app. Every change is written immediately (`updateSettings`, `setUnit`);
 * main.ts applies volumes and haptics on save change. The rows scroll when the panel is
 * taller than the screen.
 */
export class SettingsOverlay extends MenuScene {
  private boxY = 0;
  private boxH = 0;
  private closing = false;
  /** Shown in place of the title for a moment after a reset. */
  private noteT = 0;
  private readonly scroll = new Scroller();
  /** Content-space top of each row, by item id. */
  private rowTop = new Map<string, number>();
  /** x of the tap being released, so a cycling row knows which half was tapped. */
  private tapX: number | null = null;

  constructor() {
    super();
    this.backdrop = false;
  }

  private get viewTop(): number {
    return this.boxY + HEAD;
  }

  private get viewH(): number {
    return this.boxH - HEAD;
  }

  protected layout(w: number, h: number): void {
    this.boxH = Math.min(HEAD + CONTENT_H, h - 4);
    this.boxY = Math.max(2, Math.floor((h - this.boxH) / 2));
    this.rowTop.clear();
    const items: MenuItem[] = [];
    let top = 0;
    for (const [id, kind] of ROWS) {
      const it = this.button(id, 16, 0, w - 32, 22);
      if (kind === 'slider') it.slider = true;
      else if (kind === 'adjustable') it.adjustable = true;
      this.rowTop.set(id, top);
      items.push(it);
      top += ROW;
    }
    this.rowTop.set('done', top + 6);
    items.push(this.button('done', 62, 0, w - 124, 22));
    this.scroll.setContent(CONTENT_H, this.viewH);
    this.menu.setItems(items);
    this.place();
  }

  /** Moves the items to where the scroll puts them. */
  private place(): void {
    for (const it of this.menu.items) {
      const top = this.rowTop.get(it.id);
      if (top !== undefined) it.y = this.viewTop + top - Math.round(this.scroll.y);
    }
  }

  override onPointer(e: ScenePointer): void {
    if (this.scroll.pointer(e, this.viewTop)) {
      this.menu.pointer({ ...e, type: 'cancel' });
      this.place();
      return;
    }
    // Rows scrolled out of the panel's view can't be pressed.
    if (e.type === 'down' && (e.y < this.viewTop || e.y >= this.viewTop + this.viewH)) return;
    this.tapX = e.type === 'up' ? e.x : null;
    super.onPointer(e);
    this.tapX = null;
  }

  protected override nav(dx: number, dy: number): void {
    super.nav(dx, dy);
    const it = this.menu.focused;
    const top = it ? this.rowTop.get(it.id) : undefined;
    if (top === undefined || !it) return;
    this.scroll.reveal(top, top + it.h, this.viewH);
    this.place();
  }

  protected override tick(dt: number): void {
    this.noteT = Math.max(0, this.noteT - dt);
  }

  private setSlider(def: SliderDef, v: number): void {
    const next = snapSetting(def, v);
    if (next === getSettings()[def.key]) return;
    updateSettings({ [def.key]: next });
    // SFX gets an audible preview at the new level; music is already audible.
    sfx('ui_move');
  }

  /** One step of a cycling row; `dir` is +1 (up, right) or -1. */
  private step(id: string, dir: number): void {
    const s = getSettings();
    if (id === 'unit') {
      setUnit(s.unit === 'lb' ? 'kg' : 'lb');
      sfx('ui_confirm');
      return;
    }
    if (id === 'haptics') {
      updateSettings({ haptics: !s.haptics });
      if (!s.haptics) platform.haptics.impact('light');
      sfx('ui_confirm');
      return;
    }
    const patch = gymStep(id, s, dir);
    if (!patch) return;
    updateSettings(patch);
    sfx('ui_move');
  }

  protected override adjust(it: MenuItem, dx: number): void {
    const def = sliderDef(it.id);
    if (def) this.setSlider(def, stepSetting(def, getSettings()[def.key], dx));
    else this.step(it.id, dx);
  }

  protected override drag(it: MenuItem, x: number, _first: boolean): void {
    const def = sliderDef(it.id);
    if (!def) return;
    const total = pipTotal(def);
    const s = pipRect(it, total);
    // Left of the pips is the label: a press there only focuses the row.
    if (x < s.x - 10) return;
    const pips = Math.min(total, Math.max(0, Math.ceil(((x - s.x) / s.w) * total)));
    this.setSlider(def, def.min + pips * def.step);
  }

  protected activate(it: MenuItem): void {
    if (this.closing) return;
    if (it.adjustable) {
      // A tap on the right half steps up, on the left half down; a key press steps up.
      const dir = this.tapX !== null && this.tapX < it.x + it.w / 2 ? -1 : 1;
      this.step(it.id, dir);
      return;
    }
    switch (it.id) {
      case 'done':
        this.back();
        break;
      case 'reset':
        sfx('ui_confirm');
        this.later(() =>
          flow.confirm({
            title: 'ERASE?',
            lines: ['YOUR LOG, PROGRAM AND WEIGHTS.', 'SETTINGS STAY.'],
            yes: 'ERASE',
            no: 'KEEP IT',
            danger: true,
            onYes: () => {
              void eraseProgress();
              this.noteT = 2.5;
            },
          }),
        );
        break;
      case 'privacy':
        sfx('ui_confirm');
        openExternal(PRIVACY_URL);
        break;
    }
  }

  protected override back(): void {
    if (this.closing) return;
    sfx('ui_back');
    this.closing = true;
    this.later(() => flow.closeOverlay());
  }

  private value(id: string): string {
    const s = getSettings();
    const unit = s.unit.toUpperCase();
    if (id === 'unit') return unit;
    if (id === 'bar') return `${fmtWeight(s.bar)} ${unit}`;
    if (id === 'smallest') return `${fmtWeight(s.smallest)} ${unit}`;
    if (id === 'haptics') return s.haptics ? 'ON' : 'OFF';
    const rest = restDef(id);
    return rest ? clock(s[rest.key]) : '';
  }

  private label(id: string): string {
    switch (id) {
      case 'unit':
        return 'UNITS';
      case 'bar':
        return 'BAR';
      case 'smallest':
        return 'SMALLEST PLATE';
      case 'haptics':
        return 'HAPTICS';
      case 'privacy':
        return 'PRIVACY POLICY';
      case 'reset':
        return 'RESET PROGRESS';
      case 'done':
        return 'DONE';
      default:
        return restDef(id)?.label ?? sliderDef(id)?.label ?? id.toUpperCase();
    }
  }

  protected draw(r: Renderer): void {
    dim(r, 0.6);
    const s = getSettings();
    const w = r.width;
    drawPanel(r, 8, this.boxY, w - 16, this.boxH, VIOLET);
    if (this.noteT > 0) drawBigText(r, 'PROGRESS ERASED', w / 2, this.boxY + 11, 1, BANDS_PINK);
    else drawBigText(r, 'SETTINGS', w / 2, this.boxY + 9, 2, BANDS_CYAN);

    const ctx = r.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, this.viewTop - 2, w, this.viewH);
    ctx.clip();
    for (const it of this.menu.items) {
      if (it.y + it.h < this.viewTop - 2 || it.y > this.viewTop + this.viewH) continue;
      const o = { focused: this.focused(it.id), pressed: this.pressed(it.id), t: this.t };
      const def = sliderDef(it.id);
      if (def) {
        drawPipRow(r, it, def.label, pipCount(def, s[def.key]), pipTotal(def), o);
      } else if (it.adjustable) {
        const v = this.value(it.id);
        // Arrows on the focused row say it steps (and which half of it goes which way).
        drawButton(r, it, this.label(it.id), { ...o, value: o.focused ? `< ${v} >` : v });
      } else if (it.id === 'reset') {
        drawButton(r, it, this.label(it.id), { ...o, color: o.focused ? undefined : PINK.light });
      } else {
        drawButton(r, it, this.label(it.id), o);
      }
    }
    ctx.restore();
    if (this.scroll.max > 0) {
      const barH = Math.max(
        12,
        Math.round((this.viewH * this.viewH) / (this.viewH + this.scroll.max)),
      );
      const barY =
        this.viewTop + Math.round(((this.viewH - barH) * this.scroll.y) / this.scroll.max);
      r.rect(w - 12, barY, 2, barH, VOID.haze);
    }
  }
}
