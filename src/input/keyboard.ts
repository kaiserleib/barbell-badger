export const KEYS_ARROWS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] as const;
/** Menus navigate with these too, through `bindWasdNav` (src/ui/keys.ts). */
export const KEYS_WASD = ['KeyW', 'KeyA', 'KeyS', 'KeyD'] as const;
export const KEYS_PAUSE = ['Escape', 'KeyP'] as const;
export const KEYS_CONFIRM = ['Enter', 'NumpadEnter', 'Space'] as const;
export const KEYS_DECIMAL = ['Period', 'Comma', 'NumpadDecimal', 'NumpadComma'] as const;

/** A character typed into a number pad: a digit, the decimal point, or backspace. */
export type UiChar = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | 'back';

export type KeyAction = 'nav' | 'pause' | 'confirm' | 'char' | null;

function has(list: readonly string[], code: string): boolean {
  return list.includes(code);
}

/** Classifies a `KeyboardEvent.code`. Codes, not keys, so WASD works on any layout. */
export function keyAction(code: string): KeyAction {
  if (has(KEYS_ARROWS, code) || has(KEYS_WASD, code)) return 'nav';
  if (has(KEYS_PAUSE, code)) return 'pause';
  if (has(KEYS_CONFIRM, code)) return 'confirm';
  if (charFor(code) !== null) return 'char';
  return null;
}

/**
 * The character for a digit (top row or numpad), a decimal key (`.` or `,`, for locales that
 * write 137,5) or Backspace; null for anything else.
 */
export function charFor(code: string): UiChar | null {
  const m = /^(?:Digit|Numpad)([0-9])$/.exec(code);
  if (m) return m[1] as UiChar;
  if (has(KEYS_DECIMAL, code)) return '.';
  if (code === 'Backspace') return 'back';
  return null;
}

/** -1, 0 or 1 for an arrow key (UI navigation); WASD is excluded so typing never navigates. */
export function arrowNav(code: string, out: { x: number; y: number }): boolean {
  out.x = code === 'ArrowLeft' ? -1 : code === 'ArrowRight' ? 1 : 0;
  out.y = code === 'ArrowUp' ? -1 : code === 'ArrowDown' ? 1 : 0;
  return out.x !== 0 || out.y !== 0;
}
