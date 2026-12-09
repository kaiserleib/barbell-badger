// The workout in progress: a row of circles per lift, tapped as sets are done, the rest
// clock under them and Brick in the footer. The layout and the tap logic live in
// workoutView.ts; this draws them and talks to the save, audio and haptics.
import { playSfx } from '../audio';
import { Brick, lineFor, type BrickPose } from '../coach';
import type { BrickMood } from '../content/brick';
import type { ScenePointer } from '../engine/scene';
import { CYAN, MINT, PINK, RED, VOID, WHITE } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { isMilestone, liftName, waveWeek, type Program, type Workout, type WorkSet } from '../lift';
import {
  attendanceNow,
  completeWorkout,
  currentProgram,
  getSave,
  getSettings,
  openWorkout,
  saveWorkout,
  trackStates,
} from '../meta';
import { platform } from '../platform';
import {
  bigTextWidth,
  DIM,
  drawBigText,
  drawButton,
  hitTest,
  ITEM,
  MenuScene,
  buzz,
  type MenuItem,
} from '../ui';
import { backItem, clock, drawHeader, Scroller, weightLabel, weightWithUnit } from './common';
import { flow } from './flow';
import {
  Chatter,
  circleState,
  circleTarget,
  circleX,
  finishQuestion,
  footerTop,
  layoutWorkout,
  LIST_TOP,
  listRects,
  listViewH,
  parseItem,
  RestWatch,
  restElapsed,
  schemeLine,
  tapOutcome,
  zoneAt,
  type ListRect,
  type WorkoutLayout,
} from './workoutView';

interface Line {
  mood: BrickMood;
  vars?: Readonly<Record<string, string | number>>;
  pose?: BrickPose;
  poseFor?: number;
}

const POP_S = 0.1;
const BAR_W = 96;
const CLOCK_COUNTING: readonly string[] = [WHITE];
const CLOCK_DONE: readonly string[] = [MINT.hot, MINT.light, MINT.base];

export class WorkoutScene extends MenuScene {
  private readonly scroll = new Scroller();
  private readonly brick = new Brick();
  private readonly chatter = new Chatter<Line>();
  private readonly rest = new RestWatch();
  private workout: Workout | null = null;
  private program: Program | null = null;
  private view: WorkoutLayout = { blocks: [], contentH: 0 };
  private readonly rects = new Map<string, ListRect>();
  private schemes: string[] = [];
  private names: string[] = [];
  private heaviest: string[] = [];
  /** AMRAP sets Brick has already cheered, as `i_j`. */
  private readonly cheeredAmrap = new Set<string>();
  private popId = '';
  private popUntil = 0;
  private leaving = false;
  private focusOnLayout: string | null = null;

  override enter(_data?: unknown): void {
    const p = currentProgram();
    const w = p ? openWorkout() : null;
    if (!p || !w) {
      this.goHome();
      return;
    }
    this.sync();
    this.rest.prime(w, Date.now());
    if (w.lifts.every((l) => l.sets.every((s) => s.done < 0))) {
      this.say(
        attendanceNow().overdue >= 14
          ? { mood: 'wake' }
          : { mood: 'start', vars: { day: w.dayName } },
      );
    } else this.say({ mood: 'resume', vars: { day: w.dayName } });
    // Keyboard focus starts on the next set to do.
    this.focusOnLayout = this.firstEmpty(w);
  }

  // -------------------------------------------------------------------------
  // The workout comes from the save. The weight overlay (or anything else) may replace it,
  // so every frame checks, by identity, whether the stored one is still the one laid out.

  private sync(): void {
    if (this.leaving) return;
    const w = getSave().progress.workout;
    if (w === this.workout) return;
    if (!w) {
      this.goHome();
      return;
    }
    if (!this.program || this.program.id !== w.program) this.program = currentProgram();
    this.workout = w;
    this.view = layoutWorkout(w);
    this.rects.clear();
    for (const r of listRects(w, this.view)) this.rects.set(r.id, r);
    const day = this.program?.days[w.day];
    const states = trackStates();
    const unit = getSettings().unit;
    this.schemes = w.lifts.map((l) => {
      const slot = day?.slots[l.slot];
      const st = states[l.track];
      return slot ? schemeLine(slot.scheme, st ? waveWeek(slot, st) : 0) : '';
    });
    this.names = w.lifts.map((l) => liftName(l.lift));
    this.heaviest = w.lifts.map(
      (l) => `${weightWithUnit(Math.max(0, ...l.sets.map((s) => s.weight)), unit)} ▶`,
    );
    this.relayout();
  }

  private firstEmpty(w: Workout): string | null {
    for (let i = 0; i < w.lifts.length; i++) {
      const j = w.lifts[i]?.sets.findIndex((s) => s.done < 0) ?? -1;
      if (j >= 0) return `s${i}_${j}`;
    }
    return null;
  }

  protected layout(_w: number, h: number): void {
    this.scroll.setContent(this.view.contentH, listViewH(h));
    const items: MenuItem[] = [backItem()];
    for (const r of this.rects.values()) items.push({ id: r.id, x: r.x, y: r.y, w: r.w, h: r.h });
    items.push(this.button('finish', 160, h - 34, 72, 26));
    const first = this.focusOnLayout;
    this.focusOnLayout = null;
    this.menu.setItems(items, first ?? undefined);
    if (first) this.revealFocus();
    this.place();
  }

  /** Moves the list items to where the scroll puts them. */
  private place(): void {
    const s = Math.round(this.scroll.y);
    for (const it of this.menu.items) {
      const r = this.rects.get(it.id);
      if (r) it.y = LIST_TOP + r.y - s;
    }
  }

  private revealFocus(): void {
    const it = this.menu.focused;
    const r = it ? this.rects.get(it.id) : undefined;
    if (!r) return;
    this.scroll.reveal(r.revealTop, r.revealBottom, listViewH(this.height));
    this.place();
  }

  // -------------------------------------------------------------------------
  // Input.

  override onPointer(e: ScenePointer): void {
    const zone = zoneAt(e.y, this.height);
    // Drags start only in the list; moves and lifts go to the scroller whatever the zone.
    if (e.type !== 'down' || zone === 'list') {
      if (this.scroll.pointer(e, LIST_TOP)) {
        this.menu.pointer({ ...e, type: 'cancel' });
        this.place();
        return;
      }
    }
    if (e.type === 'down') {
      const it = this.menu.items[hitTest(this.menu.items, e.x, e.y)];
      if (!it) return;
      const inList = this.rects.has(it.id);
      // List items take presses only inside the list (not where the header or footer
      // covers them); the header and footer keep theirs.
      if (inList !== (zone === 'list')) return;
      // A tap on a circle is answered by its own sound, not the focus click.
      if (inList) this.menu.focusId(it.id);
    }
    super.onPointer(e);
  }

  protected override nav(dx: number, dy: number): void {
    super.nav(dx, dy);
    this.revealFocus();
  }

  protected activate(it: MenuItem): void {
    if (this.leaving) return;
    if (it.id === 'back') {
      this.back();
      return;
    }
    if (it.id === 'finish') {
      this.askFinish();
      return;
    }
    const ij = parseItem(it.id);
    if (!ij) return;
    const [i, j] = ij;
    if (j < 0) {
      buzz();
      this.later(() => flow.weight({ lift: i }));
      return;
    }
    this.tap(i, j);
  }

  private tap(i: number, j: number): void {
    const w = this.workout;
    if (!w) return;
    const s = getSettings();
    const rest = { easy: s.restEasy, hard: s.restHard, fail: s.restFail };
    const o = tapOutcome(w, i, j, rest, Date.now());
    if (!o) return;
    saveWorkout(o.workout);
    this.sync();
    // A light buzz, like a phone keyboard's, when the set ends up marked; no sound.
    if (o.state !== 'empty' && s.haptics) platform.haptics.impact('light');
    if (o.pop) {
      this.popId = `s${i}_${j}`;
      this.popUntil = this.t + POP_S;
    }
    const key = `${i}_${j}`;
    if (o.amrapReps > 0 && !this.cheeredAmrap.has(key)) {
      this.cheeredAmrap.add(key);
      this.say({ mood: 'amrap', vars: { n: o.amrapReps }, pose: 'flex', poseFor: 2 });
    } else if (o.madeToShort) this.say({ mood: 'setMissed', pose: 'smug', poseFor: 1.5 });
    else if (o.madeFromEmpty) this.say({ mood: 'setMade' });
  }

  private askFinish(): void {
    const w = this.workout;
    if (!w) return;
    buzz();
    const lines = finishQuestion(w);
    if (!lines) {
      this.later(() => this.finish());
      return;
    }
    this.later(() =>
      flow.confirm({
        title: 'FINISH?',
        lines,
        yes: 'FINISH',
        no: 'KEEP GOING',
        onYes: () => this.later(() => this.finish()),
      }),
    );
  }

  private finish(): void {
    if (this.leaving) return;
    this.leaving = true;
    const f = completeWorkout(isMilestone);
    if (f) flow.results(f);
    else flow.home();
  }

  protected override back(): void {
    if (this.leaving) return;
    buzz();
    this.goHome();
  }

  private goHome(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.later(() => flow.home());
  }

  private say(line: Line): void {
    const now = this.chatter.offer(line, this.t);
    if (now) this.speak(now);
  }

  private speak(l: Line): void {
    // The footer bubble has room for two rows.
    this.brick.sayRows(lineFor(l.mood, l.vars).slice(0, 2), l.pose, l.poseFor);
  }

  // -------------------------------------------------------------------------

  protected override tick(dt: number): void {
    this.sync();
    this.brick.update(dt);
    const waiting = this.chatter.poll(this.t);
    if (waiting) this.speak(waiting);
    const w = this.workout;
    if (!w || this.leaving) return;
    const cue = this.rest.check(w, Date.now());
    if (cue.done) {
      playSfx('rest_done');
      if (getSettings().haptics) platform.haptics.impact('medium');
    }
    if (cue.long) this.say({ mood: 'restLong' });
  }

  protected draw(r: Renderer): void {
    this.sync();
    const w = this.workout;
    const h = r.height;
    const ft = footerTop(h);
    if (w) this.drawList(r, w, ft);

    // The header goes over the list's top edge.
    drawHeader(r, w?.dayName ?? 'WORKOUT', {
      focused: this.focused('back'),
      pressed: this.pressed('back'),
      t: this.t,
    });
    if (w)
      r.text(clock((Date.now() - w.started) / 1000), r.width - 5, 12, {
        align: 'right',
        font: 'small',
        color: DIM,
      });

    r.rect(0, ft - 1, r.width, 1, VOID.grid);
    this.brick.draw(r, 22, h - 40, 1);
    this.brick.drawBubble(r, 44, h - 76, 190, 32, 'left', 18);
    if (w) this.drawRest(r, w, h);
    const fin = this.menu.items.find((it) => it.id === 'finish');
    if (fin)
      drawButton(r, fin, 'FINISH', {
        focused: this.focused('finish'),
        pressed: this.pressed('finish'),
        t: this.t,
      });
  }

  private drawList(r: Renderer, w: Workout, ft: number): void {
    const ctx = r.ctx;
    const s = Math.round(this.scroll.y);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, LIST_TOP, r.width, ft - 1 - LIST_TOP);
    ctx.clip();
    for (let i = 0; i < w.lifts.length; i++) {
      const l = w.lifts[i];
      const b = this.view.blocks[i];
      if (!l || !b) continue;
      const top = LIST_TOP + b.top - s;
      if (top + b.height < LIST_TOP - 4 || top > ft) continue;
      r.text(this.names[i] ?? '', 8, top + 3, { color: ITEM });
      r.text(this.schemes[i] ?? '', 8, top + 14, { font: 'small', color: DIM });
      const wid = `w${i}`;
      const btn = this.menu.items.find((it) => it.id === wid);
      if (btn)
        drawButton(r, btn, this.heaviest[i] ?? '', {
          focused: this.focused(wid),
          pressed: this.pressed(wid),
          t: this.t,
        });
      const cy = LIST_TOP + b.circlesY - s;
      for (let j = 0; j < l.sets.length; j++) {
        const set = l.sets[j];
        if (!set) continue;
        const x = circleX(j, b.d);
        const id = `s${i}_${j}`;
        const pop = id === this.popId && this.t < this.popUntil;
        this.drawCircle(r, x, cy, b.d, set, this.focused(id), pop);
        if (b.showWeights)
          r.text(weightLabel(set.weight), x + Math.floor(b.d / 2), cy + b.d + 3, {
            align: 'center',
            font: 'small',
            color: DIM,
          });
      }
    }
    ctx.restore();
    if (this.scroll.max > 0) {
      const viewH = ft - LIST_TOP;
      const barH = Math.max(12, Math.round((viewH * viewH) / (viewH + this.scroll.max)));
      const barY = LIST_TOP + Math.round(((viewH - barH) * this.scroll.y) / this.scroll.max);
      r.rect(r.width - 3, barY, 2, barH, VOID.haze);
    }
  }

  private drawCircle(
    r: Renderer,
    x: number,
    y: number,
    d: number,
    set: WorkSet,
    focused: boolean,
    pop: boolean,
  ): void {
    const rad = Math.floor((d - 1) / 2);
    const cx = x + rad;
    const cy = y + rad;
    // The pop draws the circle 2 px larger for a moment.
    const R = rad + (pop ? 1 : 0);
    if (focused) r.circle(cx, cy, R + 2, WHITE, false);
    const state = circleState(set);
    // Digits are 6 px tall at the top of an 8 px cell. Starting them 3 px above the centre
    // row puts that row in the middle of the digit (half a pixel low, the best an odd circle
    // allows); 4 px left the centre on the digit's bottom row, so the number looked high.
    const ty = cy - 3;
    if (state === 'empty') {
      r.circle(cx, cy, R, VOID.haze);
      r.circle(cx, cy, R - 2, VOID.void);
      r.text(circleTarget(set), cx + 1, ty, { align: 'center', color: DIM, shadow: false });
      return;
    }
    const made = state === 'made';
    r.circle(cx, cy, R, RED.outline);
    r.circle(cx, cy, R - 1, made ? RED.base : RED.dark);
    if (made) r.rect(cx - Math.floor(R / 2), cy - R + 2, R, 1, RED.light);
    r.text(String(set.done), cx + 1, ty, {
      align: 'center',
      color: made ? WHITE : PINK.light,
      shadow: false,
    });
  }

  private drawRest(r: Renderer, w: Workout, h: number): void {
    const e = restElapsed(w, Date.now());
    if (e < 0) return;
    const reached = e >= w.restFor;
    const text = clock(e);
    drawBigText(
      r,
      text,
      8 + bigTextWidth(text, 2) / 2,
      h - 34,
      2,
      reached ? CLOCK_DONE : CLOCK_COUNTING,
    );
    const y = h - 16;
    const fill = w.restFor > 0 ? Math.min(1, e / w.restFor) : 1;
    r.rect(8, y, BAR_W, 4, VOID.indigo);
    r.rect(8, y, Math.round(BAR_W * fill), 4, reached ? MINT.base : CYAN.base);
  }
}
