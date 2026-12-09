import { setVolume } from '../audio';
import type { Settings } from '../meta';

/**
 * Pushes saved settings into the mixer; main.ts calls it on every save change. Haptics
 * need nothing here: callers check `settings.haptics` before `platform.haptics.impact`.
 */
export function applySettings(s: Readonly<Settings>): void {
  setVolume('music', s.musicVolume);
  setVolume('sfx', s.sfxVolume);
}
