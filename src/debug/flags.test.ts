import { describe, expect, it } from 'vitest';
import { parseFlags } from './flags';

describe('parseFlags', () => {
  it('reads every flag in a dev build', () => {
    const f = parseFlags('?h=480&save=all&mute', true);
    expect(f).toEqual({ h: 480, save: 'all', mute: true });
  });

  it('defaults to everything off', () => {
    expect(parseFlags('', true)).toEqual({ h: null, save: null, mute: false });
  });

  it('ignores every flag in production', () => {
    expect(parseFlags('?h=480&save=all&mute', false)).toEqual({ h: null, save: null, mute: false });
  });

  it('ignores the retired arcade flags', () => {
    const f = parseFlags('?debug&perf&god&sandbox&seed=abc&t=90', true);
    expect(f).toEqual({ h: null, save: null, mute: false });
  });

  it('rejects malformed numbers and unknown save presets', () => {
    const f = parseFlags('?h=&save=everything', true);
    expect([f.h, f.save]).toEqual([null, null]);
    expect(parseFlags('?h=tall', true).h).toBeNull();
  });

  it('is frozen', () => {
    expect(Object.isFrozen(parseFlags('', true))).toBe(true);
  });
});
