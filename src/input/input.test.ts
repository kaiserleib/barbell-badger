import { describe, expect, it } from 'vitest';
import type { ScenePointer } from '../engine/scene';
import { InputManager, type UiEvent } from './input';
import type { PointerMapper } from './pointer';

// 2 CSS px per logical px.
const mapper: PointerMapper = {
  toLogical: (x, y, out) => {
    out.x = x / 2;
    out.y = y / 2;
    return out;
  },
};

function make(): InputManager {
  const im = new InputManager();
  im.setMapper(mapper);
  return im;
}

describe('InputManager pointers', () => {
  it('forwards every pointer to scenes in logical buffer coords', () => {
    const im = make();
    const seen: ScenePointer[] = [];
    im.onPointer = (e) => seen.push({ ...e });
    im.handlePointer('down', 1, 'mouse', 10, 100);
    im.handlePointer('move', 7, 'touch', 200, 400);
    im.handlePointer('up', 7, 'touch', 200, 402);
    im.handlePointer('cancel', 8, 'pen', 0, 0);
    expect(seen).toEqual([
      { type: 'down', id: 1, pointerType: 'mouse', x: 5, y: 50 },
      { type: 'move', id: 7, pointerType: 'touch', x: 100, y: 200 },
      { type: 'up', id: 7, pointerType: 'touch', x: 100, y: 201 },
      { type: 'cancel', id: 8, pointerType: 'pen', x: 0, y: 0 },
    ]);
  });

  it('captures touch and pen presses, not the mouse or later phases', () => {
    const im = make();
    expect(im.handlePointer('down', 1, 'touch', 0, 0)).toBe(true);
    expect(im.handlePointer('down', 2, 'touch', 0, 0)).toBe(true);
    expect(im.handlePointer('down', 3, 'pen', 0, 0)).toBe(true);
    expect(im.handlePointer('move', 1, 'touch', 0, 0)).toBe(false);
    expect(im.handlePointer('down', 4, 'mouse', 0, 0)).toBe(false);
  });

  it('maps one-to-one until a display is attached', () => {
    const im = new InputManager();
    let x = -1;
    im.onPointer = (e) => (x = e.x);
    im.handlePointer('down', 1, 'mouse', 17, 0);
    expect(x).toBe(17);
  });
});

describe('InputManager UI keys', () => {
  it('reports confirm, pause and arrow navigation', () => {
    const im = make();
    const seen: string[] = [];
    im.onUi = (e: UiEvent) => seen.push(e.kind === 'nav' ? `nav${e.dx},${e.dy}` : e.kind);
    im.handleKey('Enter', true, false);
    im.handleKey('Space', true, true);
    im.handleKey('ArrowUp', true, false);
    im.handleKey('ArrowUp', true, true);
    im.handleKey('ArrowLeft', false, false);
    im.handleKey('KeyW', true, false);
    im.handleKey('Escape', true, false);
    im.handleKey('KeyP', true, true);
    expect(seen).toEqual(['confirm', 'nav0,-1', 'nav0,-1', 'pause']);
  });

  it('claims the keys it knows, down and up, so the page does not scroll', () => {
    const im = make();
    for (const code of ['ArrowDown', 'KeyS', 'Space', 'Escape'])
      for (const down of [true, false]) expect(im.handleKey(code, down, false)).toBe(true);
  });

  it('ignores unrelated keys so the page keeps them', () => {
    const im = make();
    let n = 0;
    im.onUi = () => n++;
    expect(im.handleKey('KeyQ', true, false)).toBe(false);
    expect(n).toBe(0);
  });

  it('types digits, the decimal point and backspace as char events, repeats included', () => {
    const im = make();
    const seen: string[] = [];
    im.onUi = (e: UiEvent) => seen.push(e.kind === 'char' ? e.ch : e.kind);
    const codes = ['Digit2', 'Numpad5', 'Period', 'Comma', 'NumpadDecimal', 'Backspace'];
    for (const code of codes) expect(im.handleKey(code, true, false)).toBe(true);
    expect(im.handleKey('Backspace', true, true)).toBe(true);
    expect(im.handleKey('Digit9', false, false)).toBe(true);
    expect(seen).toEqual(['2', '5', '.', '.', '.', 'back', 'back']);
  });

  it('leaves the existing keys as they were', () => {
    const im = make();
    const seen: string[] = [];
    im.onUi = (e: UiEvent) => seen.push(e.kind);
    for (const code of ['Enter', 'NumpadEnter', 'Space', 'Escape', 'KeyP', 'ArrowDown'])
      im.handleKey(code, true, false);
    expect(seen).toEqual(['confirm', 'confirm', 'confirm', 'pause', 'pause', 'nav']);
  });
});
