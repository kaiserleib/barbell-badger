import './art';
import { installAudio, setMuted } from './audio';
import { flags } from './debug/flags';
import { Display } from './engine/display';
import { Loop } from './engine/loop';
import { SceneManager } from './engine/scene';
import { CanvasRenderer } from './gfx/canvasRenderer';
import { attachInput, input } from './input';
import { attendanceNow, flushSave, getSettings, onSaveChange } from './meta';
import { platform, requestPersistentStorage } from './platform';
import { registerServiceWorker, selectPlatform } from './platform/select';
import { flow, initFlow } from './scenes/flow';
import { applySettings, bindWasdNav, isUiScene, MenuScene, setMinHitSize } from './ui';

const canvas = document.getElementById('game');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('#game canvas missing');

const display = new Display(canvas, flags.h);
const renderer = new CanvasRenderer(display.ctx);
display.onResize((l) => {
  // Menu tap targets stay at least 44 CSS px on every display.
  setMinHitSize((44 * l.dpr * l.logicalW) / l.destW);
});

const scenes = new SceneManager();
attachInput(display);
input.onPointer = (e) => scenes.pointer(e);
initFlow(scenes);
// Menu keys go to whichever scene is on top.
input.onUi = (e) => {
  const top = scenes.top;
  if (isUiScene(top)) top.onUi(e);
};
bindWasdNav((dx, dy) => {
  const top = scenes.top;
  if (isUiScene(top)) top.onUi({ kind: 'nav', dx, dy });
});

// The dev hooks contract (docs/tech-stack.md → "Dev hooks"): e2e and store screenshots
// drive the app through this, so keep its names and shapes.
if (import.meta.env.DEV) {
  const hooks = window as unknown as { __scene: unknown };
  /** Logical buffer px → the CSS px to click. */
  const css = (v: number, dest: number): number => {
    const l = display.layout;
    return (dest + v * l.scale) / l.dpr;
  };
  hooks.__scene = {
    name: (): string => scenes.top?.constructor.name ?? '',
    depth: (): number => scenes.depth,
    items: () => {
      const top = scenes.top;
      if (!(top instanceof MenuScene)) return [];
      const l = display.layout;
      return top.menuItems().map(({ id, x, y, w, h }) => ({
        id,
        x,
        y,
        w,
        h,
        cssX: css(x + w / 2, l.destX),
        cssY: css(y + h / 2, l.destY),
      }));
    },
    flow,
    /** The live streak, as home shows it (e2e checks a session lands on it). */
    streak: (): number => attendanceNow().streak,
  };
}

const loop = new Loop({
  update(dt) {
    scenes.update(dt);
  },
  render(alpha) {
    scenes.render(renderer, alpha);
    display.present();
  },
});

// Native shell: swap in Capacitor services before anything subscribes to the platform.
await selectPlatform();
// Fires on load and on every change, so saved volumes reach the mixer before any sound.
onSaveChange((save) => applySettings(save.settings));
applySettings(getSettings());

// Page hidden on the web, App.pause in the native shell: write the workout in progress now
// rather than after the save's debounce, in case the app is closed from the background.
platform.lifecycle.onPause(() => void flushSave());
if (platform.kind === 'native') {
  platform.lifecycle.onPause(() => loop.pause());
  platform.lifecycle.onResume(() => syncLifecycle());
} else {
  // localStorage is best-effort storage; this lowers the odds of the save being evicted.
  void requestPersistentStorage();
}

// Pause whenever the page is hidden; resume() discards the elapsed time.
function syncLifecycle(): void {
  if (document.visibilityState === 'hidden') loop.pause();
  else if (loop.paused) loop.resume();
}
document.addEventListener('visibilitychange', syncLifecycle);
window.addEventListener('pagehide', () => loop.pause());
window.addEventListener('pageshow', syncLifecycle);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
// Unlocks audio on the first gesture and suspends it with the page lifecycle.
installAudio();
if (flags.mute) setMuted(true);

// BootScene loads the save (or a crafted one: `?save=`), then goes home.
flow.boot();
loop.start();
registerServiceWorker();
