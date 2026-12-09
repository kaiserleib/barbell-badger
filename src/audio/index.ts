import { resume, suspend } from './audio';
import * as music from './music';

export {
  getVolume,
  installAudio,
  isMuted,
  perceptualGain,
  setMuted,
  setVolume,
  unlock as unlockAudio,
  type Bus,
} from './audio';

/** Game pause: the song holds its place and goes quiet; UI sounds keep playing. */
export function suspendAudio(): void {
  suspend();
  music.setPaused(true);
}

export function resumeAudio(): void {
  resume();
  music.setPaused(false);
}
export { activeVoices, play as playSfx, playAt as playSfxAt, type PlayOpts } from './sfx';
export { SFX_IDS, type SfxId } from './presets';
export { SONG_IDS } from './songs';
export { currentSong, fadeTo, playSong, stop as stopMusic } from './music';
