// Everything Brick says. Short, dry and fond: he mocks attendance, never strength, and he is
// openly impressed by a streak. Upper case, only characters the 'ui' font has. A line wraps to
// at most BRICK_MAX_ROWS rows of BRICK_LINE_WIDTH with its placeholders at their longest.
// `{n}` is a count (days, workouts), `{day}` a workout day's name, `{lift}` a lift's name.

export const BRICK_LINE_WIDTH = 26;
export const BRICK_MAX_ROWS = 3;

export type BrickMood =
  | 'first'
  | 'greet'
  | 'streak'
  | 'today'
  | 'late'
  | 'later'
  | 'latest'
  | 'asleep'
  | 'wake'
  | 'start'
  | 'resume'
  | 'setMade'
  | 'setMissed'
  | 'amrap'
  | 'restLong'
  | 'finishMade'
  | 'finishMissed'
  | 'finishPartial'
  | 'milestone'
  | 'comeback'
  | 'deload';

export const BRICK_LINES: Readonly<Record<BrickMood, readonly string[]>> = {
  // Home, before any workout.
  first: [
    "I'M BRICK. I COUNT. LET'S GIVE ME SOMETHING TO COUNT.",
    'NEW LIFTER. NO STREAK. NO EXCUSES YET EITHER.',
    'PICK UP THE BAR. I WILL HANDLE THE NUMBERS.',
  ],
  // Home, on time, no streak to speak of.
  greet: [
    '{day} TODAY. THE BAR IS WAITING.',
    '{day}. YOU KNOW WHERE THE BAR IS.',
    "IT'S {day}. I ALREADY LOADED IT. IN SPIRIT.",
    '{day}. CHALK UP.',
    'THE PLAN SAYS {day}. I AGREE WITH THE PLAN.',
  ],
  // Home, a live streak of 2 or more.
  streak: [
    '{n} IN A ROW. DO NOT MAKE ME STOP COUNTING.',
    '{n} STRAIGHT. I AM TRYING NOT TO LOOK IMPRESSED.',
    'STREAK: {n}. {day} KEEPS IT ALIVE.',
    '{n} WORKOUTS, NO GAPS. WHO ARE YOU?',
    '{n} IN A ROW. MY BADGER HEART IS WARM.',
    '{n} STRAIGHT. THE SQUAT RACK MISSES NOTHING.',
  ],
  // Home, already trained today.
  today: [
    'DONE FOR TODAY. GO EAT SOMETHING.',
    'YOU LIFTED TODAY. SLEEP IS PART OF THE PROGRAM.',
    "THAT'S TODAY HANDLED. GO GROW.",
    'REST UP. {day} WILL STILL BE HEAVY TOMORROW.',
  ],
  // Home, 1 or 2 days past the allowed gap.
  late: [
    '{n} DAY LATE. THE BAR NOTICED. I NOTICED.',
    'YOU MISSED ONE. I WILL ALLOW IT. ONCE.',
    "{n} DAY OVER. DON'T MAKE IT A HABIT.",
    'A LITTLE LATE. {day} IS STILL HERE.',
  ],
  // Home, 3 to 6 days over.
  later: [
    '{n} DAYS. THE BAR MISSED YOU. I DID NOT.',
    '{n} DAYS LATE. I HAVE BEEN DOING CURLS ALONE.',
    'OH, YOU STILL HAVE THE APP. {n} DAYS.',
    '{n} DAYS. YOUR SQUAT WROTE YOU A LETTER.',
    "I'M NOT MAD. {n} DAYS. I'M BADGER-MAD.",
    '{n} DAYS. THE PLATES GOT DUSTY. I CHECKED.',
  ],
  // Home, 7 to 13 days over.
  latest: [
    '{n} DAYS. I TOLD THE RACK YOU WERE SICK.',
    '{n} DAYS. I KEPT YOUR SPOT WARM. BARELY.',
    'OVER A WEEK. THE GYM ASKED ABOUT YOU.',
    '{n} DAYS. I RENAMED YOUR STREAK "A MEMORY".',
  ],
  // Home, two weeks or more: he is asleep, and this is shown dimmed.
  asleep: ['ZZZ... {n} DAYS... ZZZ...', 'ZZZ. WAKE ME WHEN YOU LIFT.'],
  // Pressing START after a long absence.
  wake: [
    "HUH? OH. YOU'RE BACK. GOOD. LIGHT TODAY.",
    "I WASN'T SLEEPING. I WAS DELOADING.",
    'WHO TURNED ON THE LIGHTS? FINE. LIFT.',
  ],
  // The workout screen opens.
  start: [
    'TAP A CIRCLE WHEN THE SET IS DONE.',
    'ONE SET AT A TIME. I WILL KEEP SCORE.',
    "FIRST SET. NOBODY'S WATCHING. I AM.",
    "LET'S GO. {day}.",
  ],
  // Workout screen, reopening a workout that already has marked sets.
  resume: ['BACK. WHERE WERE WE?', 'PICKING UP WHERE YOU LEFT IT.', '{day}, PART TWO.'],
  setMade: ['GOOD SET.', 'CLEAN.', 'THAT MOVED.', 'NICE. REST.', 'SOLID. BREATHE.', 'EASY? GOOD.'],
  setMissed: [
    'SHORT. IT HAPPENS. REST LONGER.',
    'THE BAR WON THAT ONE. REMATCH NEXT SET.',
    'MISSED REPS ARE STILL REPS. MOSTLY.',
    "HEAVY TODAY. DON'T RUSH THE NEXT ONE.",
  ],
  // An AMRAP set beat its minimum.
  amrap: [
    '{n} REPS. SHOW-OFF. I LOVED IT.',
    '{n}! THAT WAS NOT IN THE PLAN.',
    '{n} REPS. WRITE IT DOWN. I DID.',
  ],
  restLong: [
    'REST IS OVER. THE BAR IS GETTING COLD.',
    "STILL RESTING? I'M AGING.",
    'NEXT SET. I BELIEVE IN YOU. HURRY.',
  ],
  // Results.
  finishMade: [
    'EVERY REP. NEXT TIME, MORE WEIGHT.',
    'ALL OF IT. I WOULD HUG YOU BUT I AM A BADGER.',
    'CLEAN SHEET. GO EAT.',
    'THAT IS HOW IT IS DONE. SAME TIME NEXT TIME.',
  ],
  finishMissed: [
    'SOME MISSES. WE TRY AGAIN NEXT TIME.',
    'NOT EVERY REP. STILL SHOWED UP. THAT COUNTS.',
    'THE BAR WON A FEW. YOU WON THE WORKOUT.',
  ],
  finishPartial: [
    'YOU SKIPPED SOME. I SAW. I SAY NOTHING.',
    'HALF A WORKOUT IS A WHOLE STREAK DAY.',
    'SHORT ONE TODAY. IT STILL COUNTS.',
  ],
  milestone: [
    '{n} IN A ROW! I AM FLEXING FOR YOU.',
    '{n} STRAIGHT! TELL NO ONE I GOT EMOTIONAL.',
    '{n}! THAT IS A REAL STREAK. A REAL ONE.',
    '{n} WORKOUTS, NO GAPS. I AM IN AWE.',
    "{n}! I'M PUTTING THIS ON THE FRIDGE.",
  ],
  comeback: [
    'BACK ON THE BAR. NEW STREAK: 1. WE BUILD.',
    "WELCOME BACK. LET'S NOT DO THAT AGAIN.",
    'STREAK RESTARTED. THE BEST TIME WAS THEN. THE NEXT BEST IS NOW.',
  ],
  deload: [
    '{lift} GOES DOWN A LITTLE. THEN BACK UP.',
    'A DELOAD ON {lift}. A STEP BACK, NOT A STEP OFF.',
  ],
};

/** The longest value each placeholder can take, for the fit test. */
export const PLACEHOLDER_MAX: Readonly<Record<string, string>> = {
  n: '999',
  day: 'DEADLIFT DAY',
  lift: 'CLOSE-GRIP BENCH',
};

/** Splits a line into rows of at most `width` characters, at spaces. */
export function wrapLine(line: string, width = BRICK_LINE_WIDTH): string[] {
  const rows: string[] = [];
  let row = '';
  for (const word of line.split(' ')) {
    if (row === '') row = word;
    else if (row.length + 1 + word.length <= width) row += ` ${word}`;
    else {
      rows.push(row);
      row = word;
    }
  }
  if (row !== '') rows.push(row);
  return rows;
}

export function fillLine(line: string, vars: Readonly<Record<string, string>>): string {
  return line.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m);
}
