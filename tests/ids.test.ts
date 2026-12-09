import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import '../src/art';
import '../src/gfx/ui';
import { SFX_IDS, SONG_IDS } from '../src/audio';
import { hasSprite } from '../src/gfx/sprite';

// Screens are written apart, in parallel, and only agree on ids by convention: an
// sfx, song or sprite id that nothing defines fails silently at run time. This reads
// the source. When a ticket adds a sprite id prefix, add it to SPRITE_PREFIXES.

const SPRITE_PREFIXES = ['icon', 'ui', 'brick'];

function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) sources(path, out);
    else if (name.endsWith('.ts') && !name.endsWith('.test.ts')) out.push(path);
  }
  return out;
}

const FILES = sources('src').map((path) => ({ path, text: readFileSync(path, 'utf8') }));
const ALL = FILES.map((f) => f.text).join('\n');

function matches(re: RegExp, text = ALL): string[] {
  return [...text.matchAll(re)].map((m) => m[1] as string);
}

describe('id audit', () => {
  it('every sfx id emitted has a preset, and every preset is used', () => {
    const used = new Set([
      // The menus' helper and direct plays, also in `cond ? 'a' : 'b'` form.
      ...matches(/\b(?:sfx|playSfx|playSfxAt)\('([a-z_]+)'/g),
      ...matches(/\b(?:sfx|playSfx|playSfxAt)\([^)]*?\?\s*'([a-z_]+)'/g),
      ...matches(/\b(?:sfx|playSfx|playSfxAt)\([^)]*?:\s*'([a-z_]+)'/g),
      // Models that hand a sound to their scene in an `sfx:` field.
      ...ALL.split('\n')
        .filter((line) => /\bsfx\??:/.test(line))
        .flatMap((line) => matches(/(?:sfx\??:|\?|:)\s*'([a-z_]+)'/g, line)),
    ]);
    const known = new Set<string>(SFX_IDS);
    expect([...used].filter((id) => !known.has(id))).toEqual([]);
    expect(SFX_IDS.filter((id) => !used.has(id))).toEqual([]);
  });

  it('every song requested exists', () => {
    const asked = new Set([
      ...matches(/\bplaySong\('([a-z0-9_]+)'/g),
      ...matches(/\bfadeTo\('([a-z0-9_]+)'/g),
    ]);
    // Nothing in the app requests a song yet (the theme played only in the retired
    // placeholder game), so this only guards requests that get added later.
    expect(SONG_IDS.length).toBeGreaterThan(0);
    expect([...asked].filter((id) => !SONG_IDS.includes(id))).toEqual([]);
  });

  it('every sprite id named in the source is defined', () => {
    const re = new RegExp(`'((?:${SPRITE_PREFIXES.join('|')})_[a-z0-9_]+)'`, 'g');
    const ids = new Set(matches(re));
    expect(ids.size).toBeGreaterThan(3);
    // Anything that looks like a sprite id is either a sprite or a sound.
    const sounds = new Set<string>(SFX_IDS);
    expect([...ids].filter((id) => !hasSprite(id) && !sounds.has(id))).toEqual([]);
  });
});
