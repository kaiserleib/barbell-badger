import type { Display, Point } from '../engine/display';

/** Screen -> logical mapping, abstracted so InputManager runs in tests without a DOM. */
export interface PointerMapper {
  /** Client (CSS) px -> logical buffer px. */
  toLogical(clientX: number, clientY: number, out: Point): Point;
}

export function displayMapper(display: Display): PointerMapper {
  return { toLogical: (x, y, out) => display.screenToLogical(x, y, out) };
}

export type PointerPhase = 'down' | 'move' | 'up' | 'cancel';

export interface InputSink {
  /** Returns true when the pointer should be captured. */
  handlePointer(
    type: PointerPhase,
    id: number,
    pointerType: string,
    clientX: number,
    clientY: number,
  ): boolean;
  /** Returns true when the key was used, so the page default (scrolling) is suppressed. */
  handleKey(code: string, down: boolean, repeat: boolean): boolean;
}

/** Pointer Events on the canvas plus keys on the window. Returns a detach function. */
export function bindDom(canvas: HTMLCanvasElement, sink: InputSink): () => void {
  const down = (e: PointerEvent): void => {
    if (sink.handlePointer('down', e.pointerId, e.pointerType, e.clientX, e.clientY)) {
      // Capture keeps a dragging finger's moves and up coming even if it slides off the canvas.
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // The pointer can already be gone after a very short tap.
      }
    }
    if (e.pointerType !== 'mouse') e.preventDefault();
  };
  const move = (e: PointerEvent): void => {
    sink.handlePointer('move', e.pointerId, e.pointerType, e.clientX, e.clientY);
  };
  const up = (e: PointerEvent): void => {
    sink.handlePointer('up', e.pointerId, e.pointerType, e.clientX, e.clientY);
  };
  const cancel = (e: PointerEvent): void => {
    sink.handlePointer('cancel', e.pointerId, e.pointerType, e.clientX, e.clientY);
  };
  const key = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (sink.handleKey(e.code, e.type === 'keydown', e.repeat)) e.preventDefault();
  };
  // Older iOS Safari still pinch-zooms despite touch-action and user-scalable=no.
  const gesture = (e: Event): void => e.preventDefault();

  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', cancel);
  window.addEventListener('keydown', key);
  window.addEventListener('keyup', key);
  document.addEventListener('gesturestart', gesture);

  return () => {
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', up);
    canvas.removeEventListener('pointercancel', cancel);
    window.removeEventListener('keydown', key);
    window.removeEventListener('keyup', key);
    document.removeEventListener('gesturestart', gesture);
  };
}
