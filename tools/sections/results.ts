import '../../src/art';
import { CanvasRenderer } from '../../src/gfx/canvasRenderer';
import { VOID } from '../../src/gfx/palette';
import {
  attendance,
  dayNumber,
  finishWorkout,
  FIVE_BY_FIVE,
  isMilestone,
  startWorkout,
  type Gear,
  type TrackState,
} from '../../src/lift';
import type { Finished, SaveData } from '../../src/meta';
import { ResultsScene } from '../../src/scenes/ResultsScene';
import { debugSave } from '../../src/ui';
import { el, pixelCanvas, registerGallerySection } from '../galleryRegistry';

const MIN = 60_000;
/** Seconds each case plays before it starts over, so the count-up and the deload line show. */
const LOOP = 9;

/**
 * What `completeWorkout` would return for the next workout on a crafted save, done here with
 * the pure engine so the gallery never swaps the app's save. `done` marks each set.
 */
function finish(
  s: SaveData,
  now: number,
  done: (lift: number, set: number, reps: number) => number,
  tracks: Readonly<Record<string, TrackState>> = s.progress.tracks,
): Finished {
  const p = FIVE_BY_FIVE;
  const gear: Gear = { unit: s.settings.unit, bar: s.settings.bar, smallest: s.settings.smallest };
  const today = dayNumber(new Date(now));
  const days = s.progress.history.map((e) => e.day);
  const w = startWorkout(p, s.progress.nextDay, tracks, gear, now - (47 * MIN + 12_000));
  w.lifts.forEach((l, li) => l.sets.forEach((x, si) => (x.done = done(li, si, x.reps))));
  const r = finishWorkout(p, tracks, w, gear, now, today);
  const after = attendance([...days, today], today, p.perWeek);
  const milestone =
    isMilestone(after.streak) && after.streak > s.progress.cheered ? after.streak : 0;
  return {
    entry: r.entry,
    before: attendance(days, today, p.perWeek),
    after,
    milestone,
    started: w.started,
  };
}

function cases(now: number): [string, Finished][] {
  const all = debugSave('all', now);
  const clean = finish(all, now, (_l, _s, reps) => reps);
  // One workout fewer logged, and none cheered past 20: this one makes 30.
  const short = debugSave('all', now);
  short.progress = { ...short.progress, history: short.progress.history.slice(1), cheered: 20 };
  const milestone = finish(short, now, (_l, _s, reps) => reps);
  // The squat on its third miss running: it deloads, and the bench is skipped.
  const squat = all.progress.tracks.squat;
  const tracks = squat ? { ...all.progress.tracks, squat: { ...squat, fails: 2 } } : undefined;
  const deload = finish(
    all,
    now,
    (l, set, reps) => (l === 0 ? (set < 3 ? reps : reps - 2) : l === 1 ? -1 : reps),
    tracks,
  );
  return [
    ['Clean (?save=all)', clean],
    ['Milestone', milestone],
    ['Deload', deload],
  ];
}

// The results screen on three finished workouts, drawn by the real scene (display only).
registerGallerySection('Results', (root, g) => {
  const now = Date.now();
  const list = cases(now);
  const views: { scene: ResultsScene; data: Finished; r: CanvasRenderer }[] = [];
  const grid = el('div', { class: 'grid' });
  const add = (name: string, data: Finished, h: number): void => {
    const c = pixelCanvas(240, h, Math.min(g.zoom, 2), VOID.void);
    grid.append(el('div', { class: 'card' }, el('h3', { text: `${name}  h=${h}` }), c.canvas));
    const scene = new ResultsScene();
    scene.enter(data);
    views.push({ scene, data, r: new CanvasRenderer(c.ctx) });
  };
  for (const [name, data] of list) add(name, data, 400);
  const first = list[0];
  if (first) add(first[0], first[1], 520);
  root.append(
    el('p', {
      class: 'label',
      text: `Each case replays every ${LOOP} s: the streak counts up, the deload line follows the verdict.`,
    }),
    grid,
  );
  let t = 0;
  g.animate((dt) => {
    const step = Math.min(dt, 0.05);
    t += step;
    const restart = t >= LOOP;
    if (restart) t = 0;
    for (const v of views) {
      if (restart) v.scene.enter(v.data);
      v.scene.update(step);
      v.scene.render(v.r);
    }
  });
});
