import { describe, expect, it } from 'vitest';
import { arrowNav, charFor, keyAction } from './keyboard';

describe('key classification', () => {
  it('classifies actions', () => {
    expect(keyAction('KeyD')).toBe('nav');
    expect(keyAction('ArrowLeft')).toBe('nav');
    expect(keyAction('Escape')).toBe('pause');
    expect(keyAction('KeyP')).toBe('pause');
    expect(keyAction('Enter')).toBe('confirm');
    expect(keyAction('Space')).toBe('confirm');
    expect(keyAction('KeyQ')).toBeNull();
  });

  it('only arrows navigate menus here', () => {
    const out = { x: 0, y: 0 };
    expect(arrowNav('ArrowDown', out)).toBe(true);
    expect(out).toEqual({ x: 0, y: 1 });
    expect(arrowNav('ArrowLeft', out)).toBe(true);
    expect(out).toEqual({ x: -1, y: 0 });
    expect(arrowNav('KeyS', out)).toBe(false);
  });

  it('reads digits, decimal keys and backspace as characters', () => {
    for (let d = 0; d <= 9; d++) {
      expect(charFor(`Digit${d}`)).toBe(String(d));
      expect(charFor(`Numpad${d}`)).toBe(String(d));
      expect(keyAction(`Digit${d}`)).toBe('char');
    }
    for (const code of ['Period', 'Comma', 'NumpadDecimal', 'NumpadComma'])
      expect(charFor(code)).toBe('.');
    expect(charFor('Backspace')).toBe('back');
    expect(keyAction('Backspace')).toBe('char');
    expect(charFor('KeyA')).toBeNull();
    expect(charFor('NumpadEnter')).toBeNull();
    expect(keyAction('NumpadEnter')).toBe('confirm');
  });
});
