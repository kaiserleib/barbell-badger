// The screen the app opens on: Brick and his line for the user's attendance, the streak, the
// next workout (or the one in progress) and START.
import { Brick } from '../coach';
import { CYAN, PINK, WHITE } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { platform } from '../platform';
import {
  attendanceNow,
  currentProgram,
  gear,
  getSave,
  onSaveChange,
  openWorkout,
  saveWorkout,
  setNextDay,
  trackStates,
} from '../meta';
import {
  BANDS_CYAN,
  BANDS_GOLD,
  DIM,
  drawBigText,
  drawButton,
  drawPanel,
  drawSelectBar,
  ITEM,
  MenuScene,
  buzz,
  textY,
  type MenuItem,
} from '../ui';
import { flow } from './flow';
import { homeModel, type HomeModel } from './home';

const BRICK_X = 44;
const BRICK_FEET = 118;
const BUBBLE = { x: 86, y: 40, w: 146, h: 42, tail: 20 } as const;
const STREAK_Y = 126;
const PANEL_X = 8;
const PANEL_Y = 176;
const PANEL_W = 224;
const LINE_H = 14;
/** First lift line, below the panel's top row. */
const LINES_Y = 31;

const LABELS: Readonly<Record<string, string>> = {
  history: 'HISTORY',
  programs: 'PROGRAM',
  settings: 'SETTINGS',
};

/** The home model from the save as it is now. */
function readModel(): HomeModel {
  const s = getSave();
  return homeModel({
    program: currentProgram(),
    nextDay: s.progress.nextDay,
    states: trackStates(),
    gear: gear(),
    workout: s.progress.workout,
    attendance: attendanceNow(),
    workouts: s.stats.workouts,
    now: Date.now(),
  });
}

export class HomeScene extends MenuScene {
  private readonly brick = new Brick();
  private model: HomeModel | null = null;
  private dirty = false;
  private unsubscribe: (() => void) | null = null;

  override enter(_data?: unknown): void {
    this.model = readModel();
    // The day arrows, DISCARD and the settings overlay (units) change the save under us.
    this.unsubscribe = onSaveChange(() => (this.dirty = true));
    this.brick.base = this.model.mood.pose;
    this.brick.say(this.model.mood.mood, this.vars());
  }

  override exit(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  /** The model; read lazily for a scene drawn without `enter` (the gallery's Menus section). */
  private get m(): HomeModel {
    this.model ??= readModel();
    return this.model;
  }

  private vars(): { n: number; day: string } {
    return { n: this.m.mood.n, day: this.m.dayName };
  }

  private panelH(): number {
    return 34 + LINE_H * Math.max(1, this.m.lines.length);
  }

  protected override tick(dt: number): void {
    this.brick.update(dt);
    if (this.dirty) {
      this.dirty = false;
      this.model = readModel();
      this.relayout();
    }
  }

  protected layout(_w: number, h: number): void {
    const m = this.m;
    const items: MenuItem[] = [this.button('brick', 8, 46, 72, 72)];
    if (m.hasProgram && !m.inProgress && m.days > 1)
      items.push(
        this.button('prevDay', 12, PANEL_Y + 6, 26, 22),
        this.button('nextDay', 202, PANEL_Y + 6, 26, 22),
      );
    const startY = PANEL_Y + this.panelH() + 10;
    items.push(this.button('start', 40, startY, 160, 30));
    if (m.inProgress) items.push(this.button('discard', 70, startY + 36, 100, 22));
    const by = h - 32;
    items.push(
      this.button('history', 6, by, 72, 24),
      this.button('programs', 84, by, 72, 24),
      this.button('settings', 162, by, 72, 24),
    );
    const keep = this.menu.focused?.id;
    this.menu.setItems(items, keep && items.some((it) => it.id === keep) ? keep : 'start');
  }

  protected activate(it: MenuItem): void {
    const m = this.m;
    switch (it.id) {
      case 'brick':
        buzz();
        this.brick.say(m.mood.mood, this.vars());
        return;
      case 'prevDay':
      case 'nextDay':
        buzz();
        setNextDay(m.day + (it.id === 'nextDay' ? 1 : -1));
        return;
      case 'start':
        buzz();
        if (!m.hasProgram) this.later(() => flow.programs());
        else
          this.later(() => {
            openWorkout();
            flow.workout();
          });
        return;
      case 'discard':
        buzz();
        this.later(() =>
          flow.confirm({
            title: 'DISCARD?',
            lines: ['THE SETS YOU MARKED ARE LOST.'],
            yes: 'DISCARD',
            no: 'KEEP IT',
            danger: true,
            onYes: () => saveWorkout(null),
          }),
        );
        return;
      case 'history':
        buzz();
        this.later(() => flow.history());
        return;
      case 'programs':
        buzz();
        this.later(() => flow.programs());
        return;
      case 'settings':
        buzz();
        this.later(() => flow.settings());
        return;
    }
  }

  // Nowhere to go back to: Esc does nothing, and Android's Back leaves for the launcher
  // with the app still running (a workout in progress is in the save either way).
  protected override back(): void {
    platform.leave?.();
  }

  protected draw(r: Renderer): void {
    const m = this.m;
    drawBigText(r, 'BARBELL BADGER', r.width / 2, 8, 1, BANDS_GOLD);

    if (this.focused('brick')) drawBrackets(r, 8, 46, 72, 72);
    this.brick.draw(r, BRICK_X, BRICK_FEET, 2);
    this.brick.drawBubble(r, BUBBLE.x, BUBBLE.y, BUBBLE.w, BUBBLE.h, 'left', BUBBLE.tail);

    r.text('STREAK', 60, STREAK_Y, { align: 'center', color: DIM });
    drawBigText(r, String(m.streak), 60, STREAK_Y + 11, 3, BANDS_GOLD);
    if (m.streak === 0 && m.lost > 0)
      r.text(`LAST STREAK ${m.lost}`, 60, STREAK_Y + 38, { align: 'center', color: DIM });
    r.text('WORKOUTS', 180, STREAK_Y, { align: 'center', color: DIM });
    drawBigText(r, String(m.workouts), 180, STREAK_Y + 15, 2, BANDS_CYAN);

    this.drawNext(r, m);

    for (const it of this.menu.items) {
      if (it.id === 'brick' || it.id === 'prevDay' || it.id === 'nextDay') continue;
      const o = { focused: this.focused(it.id), pressed: this.pressed(it.id), t: this.t };
      if (it.id === 'start') drawButton(r, it, m.start, o);
      else if (it.id === 'discard')
        drawButton(r, it, 'DISCARD', { ...o, color: o.focused ? undefined : PINK.light });
      else drawButton(r, it, LABELS[it.id] ?? it.id, o);
    }
  }

  /** The next-workout panel: the day (with its arrows), then a line per lift. */
  private drawNext(r: Renderer, m: HomeModel): void {
    const y = PANEL_Y;
    drawPanel(r, PANEL_X, y, PANEL_W, this.panelH());
    const cx = PANEL_X + PANEL_W / 2;
    if (!m.hasProgram) {
      r.text('NO PROGRAM YET', cx, textY(y + 6, 22), { align: 'center', color: WHITE });
      r.text('PICK ONE TO START.', cx, y + LINES_Y, { align: 'center', color: DIM });
      return;
    }
    if (m.inProgress) {
      r.text(m.dayName, cx, y + 8, { align: 'center', color: WHITE });
      r.text(m.progress, cx, y + 19, { align: 'center', color: DIM });
    } else {
      r.text(m.dayName, cx, textY(y + 6, 22), { align: 'center', color: WHITE });
      for (const it of this.menu.items) {
        if (it.id !== 'prevDay' && it.id !== 'nextDay') continue;
        const focused = this.focused(it.id);
        const p = this.pressed(it.id) ? 1 : 0;
        if (focused) drawSelectBar(r, it.x, it.y + p, it.w, it.h, this.t);
        r.text(it.id === 'prevDay' ? '←' : '→', it.x + it.w / 2, textY(it.y + p, it.h), {
          align: 'center',
          color: focused ? WHITE : CYAN.light,
        });
      }
    }
    m.lines.forEach((l, i) => {
      const ly = y + LINES_Y + i * LINE_H;
      r.text(l.name, PANEL_X + 8, ly, { color: l.more ? DIM : ITEM });
      if (!l.more) r.text(l.summary, PANEL_X + PANEL_W - 8, ly, { align: 'right', color: WHITE });
    });
  }
}

/** Pink corner brackets round Brick while the keyboard is on him. */
function drawBrackets(r: Renderer, x: number, y: number, w: number, h: number): void {
  const c = PINK.base;
  const k = 6;
  const r0 = x + w - 1;
  const b0 = y + h - 1;
  r.rect(x, y, k, 1, c);
  r.rect(x, y, 1, k, c);
  r.rect(r0 - k + 1, y, k, 1, c);
  r.rect(r0, y, 1, k, c);
  r.rect(x, b0, k, 1, c);
  r.rect(x, b0 - k + 1, 1, k, c);
  r.rect(r0 - k + 1, b0, k, 1, c);
  r.rect(r0, b0 - k + 1, 1, k, c);
}
