import type { Point } from '../engine/display';
import type { ScenePointer } from '../engine/scene';
import { arrowNav, charFor, keyAction, type UiChar } from './keyboard';
import type { InputSink, PointerMapper, PointerPhase } from './pointer';

export type { UiChar } from './keyboard';

export type UiEvent =
  | { kind: 'pause' }
  | { kind: 'confirm' }
  | { kind: 'nav'; dx: number; dy: number }
  | { kind: 'char'; ch: UiChar };

const UI_PAUSE: UiEvent = { kind: 'pause' };
const UI_CONFIRM: UiEvent = { kind: 'confirm' };

/** Used until `attachInput()` provides the display mapping. */
const IDENTITY_MAPPER: PointerMapper = {
  toLogical: (x, y, out) => {
    out.x = x;
    out.y = y;
    return out;
  },
};

/**
 * Routes pointers (in logical buffer coords) and menu keys to the app. DOM-free:
 * `bindDom` (pointer.ts) feeds it, and tests call the handlers directly.
 */
export class InputManager implements InputSink {
  /** Every pointer, in logical buffer coords. The object is reused: copy what you keep. */
  onPointer: ((e: ScenePointer) => void) | null = null;
  /**
   * Menu keys: pause (Esc/P), confirm (Enter/Space), nav (arrows, repeats while held), and
   * char (digits, `.`/`,`, Backspace; repeats while held) for the number pad.
   */
  onUi: ((e: UiEvent) => void) | null = null;

  private mapper: PointerMapper = IDENTITY_MAPPER;
  private readonly pt: Point = { x: 0, y: 0 };
  private readonly scenePt: ScenePointer = {
    type: 'move',
    id: 0,
    pointerType: '',
    x: 0,
    y: 0,
  };
  private readonly navDir = { x: 0, y: 0 };
  private readonly nav = { kind: 'nav' as const, dx: 0, dy: 0 };

  setMapper(mapper: PointerMapper): void {
    this.mapper = mapper;
  }

  handlePointer(
    type: PointerPhase,
    id: number,
    pointerType: string,
    clientX: number,
    clientY: number,
  ): boolean {
    const p = this.mapper.toLogical(clientX, clientY, this.pt);
    if (this.onPointer) {
      const e = this.scenePt;
      e.type = type;
      e.id = id;
      e.pointerType = pointerType;
      e.x = p.x;
      e.y = p.y;
      this.onPointer(e);
    }
    // A finger or pen that starts a scroll drag keeps reporting even off the canvas.
    return type === 'down' && pointerType !== 'mouse';
  }

  handleKey(code: string, down: boolean, repeat: boolean): boolean {
    const action = keyAction(code);
    if (action === null) return false;
    if (!down) return true;
    if (action === 'nav') {
      if (this.onUi && arrowNav(code, this.navDir)) {
        this.nav.dx = this.navDir.x;
        this.nav.dy = this.navDir.y;
        this.onUi(this.nav);
      }
    } else if (action === 'char') {
      const ch = charFor(code);
      if (this.onUi && ch !== null) this.onUi({ kind: 'char', ch });
    } else if (!repeat) {
      this.onUi?.(action === 'pause' ? UI_PAUSE : UI_CONFIRM);
    }
    return true;
  }
}
