// Attendance: the streak and how late the next workout is. A gap between workouts is a
// miss when it is longer than the program allows.

/** Local calendar day as an integer (days since the epoch, in the device's time zone). */
export function dayNumber(now: Date = new Date()): number {
  return Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000);
}

/** Longest gap in days between two workouts that still keeps a streak. */
export function allowedGap(perWeek: number): number {
  if (perWeek >= 5) return 2;
  if (perWeek >= 3) return 3;
  if (perWeek === 2) return 5;
  return 8;
}

export interface Attendance {
  /** Workouts in a row with no missed day between them, counting a live streak only. */
  streak: number;
  /** The streak that ended, when the current one is 0 because of a miss. */
  lost: number;
  /** Days past the allowed gap since the last workout (0 when on time). */
  overdue: number;
  /** Days since the last workout; -1 when there is none. */
  since: number;
  /** Workouts ever. */
  total: number;
}

/** `days` are the calendar days of every logged workout, in any order. */
export function attendance(days: readonly number[], today: number, perWeek: number): Attendance {
  const total = days.length;
  if (total === 0) return { streak: 0, lost: 0, overdue: 0, since: -1, total };
  const sorted = [...days].sort((a, b) => a - b);
  const gap = allowedGap(perWeek);
  let run = 1;
  for (let i = sorted.length - 1; i > 0; i--) {
    if ((sorted[i] as number) - (sorted[i - 1] as number) > gap) break;
    run++;
  }
  const last = sorted[sorted.length - 1] as number;
  const since = today - last;
  const overdue = Math.max(0, since - gap);
  if (overdue > 0) return { streak: 0, lost: run, overdue, since, total };
  return { streak: run, lost: 0, overdue: 0, since, total };
}

/** Streak lengths Brick makes a fuss about. */
export const MILESTONES: readonly number[] = [
  3, 5, 10, 15, 20, 30, 40, 50, 75, 100, 150, 200, 250, 300, 365, 500,
];

export function isMilestone(n: number): boolean {
  return MILESTONES.includes(n) || (n > 500 && n % 100 === 0);
}
