// What Brick says on the home screen, from attendance alone: on time he greets you or admires
// the streak; late, he teases in proportion; two weeks gone, he has fallen asleep.
import type { BrickMood } from '../content/brick';
import type { Attendance } from '../lift';
import type { BrickPose } from './brick';

export interface HomeLine {
  mood: BrickMood;
  /** The count for `{n}`. */
  n: number;
  /** The pose he rests in. */
  pose: BrickPose;
}

export function homeMood(a: Attendance): HomeLine {
  if (a.since < 0) return { mood: 'first', n: 0, pose: 'idle' };
  if (a.overdue >= 14) return { mood: 'asleep', n: a.since, pose: 'sleep' };
  if (a.overdue >= 7) return { mood: 'latest', n: a.since, pose: 'smug' };
  if (a.overdue >= 3) return { mood: 'later', n: a.since, pose: 'smug' };
  if (a.overdue >= 1) return { mood: 'late', n: a.overdue, pose: 'smug' };
  if (a.since === 0) return { mood: 'today', n: a.streak, pose: 'idle' };
  if (a.streak >= 2) return { mood: 'streak', n: a.streak, pose: a.streak >= 5 ? 'flex' : 'idle' };
  return { mood: 'greet', n: a.streak, pose: 'idle' };
}
