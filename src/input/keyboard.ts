export const KEYS_ARROWS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] as const;
/** Menus navigate with these too, through `bindWasdNav` (src/ui/keys.ts). */
export const KEYS_WASD = ['KeyW', 'KeyA', 'KeyS', 'KeyD'] as const;
export const KEYS_PAUSE = ['Escape', 'KeyP'] as const;
export const KEYS_CONFIRM = ['Enter', 'NumpadEnter', 'Space'] as const;

export type KeyAction = 'nav' | 'pause' | 'confirm' | null;

function has(list: readonly string[], code: string): boolean {
  return list.includes(code);
}

/** Classifies a `KeyboardEvent.code`. Codes, not keys, so WASD works on any layout. */
export function keyAction(code: string): KeyAction {
  if (has(KEYS_ARROWS, code) || has(KEYS_WASD, code)) return 'nav';
  if (has(KEYS_PAUSE, code)) return 'pause';
  if (has(KEYS_CONFIRM, code)) return 'confirm';
  return null;
}

/** -1, 0 or 1 for an arrow key (UI navigation); WASD is excluded so typing never navigates. */
export function arrowNav(code: string, out: { x: number; y: number }): boolean {
  out.x = code === 'ArrowLeft' ? -1 : code === 'ArrowRight' ? 1 : 0;
  out.y = code === 'ArrowUp' ? -1 : code === 'ArrowDown' ? 1 : 0;
  return out.x !== 0 || out.y !== 0;
}
