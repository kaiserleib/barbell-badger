// The exercises a program can use. Ids are saved in programs and history, so never rename one.
import type { Lift } from './types';

export const LIFTS: readonly Lift[] = [
  // Barbell
  { id: 'squat', name: 'SQUAT', equipment: 'barbell', lower: true },
  { id: 'bench', name: 'BENCH PRESS', equipment: 'barbell' },
  { id: 'row', name: 'BARBELL ROW', equipment: 'barbell' },
  { id: 'ohp', name: 'OVERHEAD PRESS', equipment: 'barbell' },
  { id: 'deadlift', name: 'DEADLIFT', equipment: 'barbell', lower: true },
  { id: 'front_squat', name: 'FRONT SQUAT', equipment: 'barbell', lower: true },
  { id: 'incline', name: 'INCLINE BENCH', equipment: 'barbell' },
  { id: 'close_grip', name: 'CLOSE-GRIP BENCH', equipment: 'barbell' },
  { id: 'rdl', name: 'ROMANIAN DL', equipment: 'barbell', lower: true },
  { id: 'sumo', name: 'SUMO DEADLIFT', equipment: 'barbell', lower: true },
  { id: 'power_clean', name: 'POWER CLEAN', equipment: 'barbell', lower: true },
  { id: 'pendlay', name: 'PENDLAY ROW', equipment: 'barbell' },
  { id: 'push_press', name: 'PUSH PRESS', equipment: 'barbell' },
  { id: 'good_morning', name: 'GOOD MORNING', equipment: 'barbell', lower: true },
  { id: 'hip_thrust', name: 'HIP THRUST', equipment: 'barbell', lower: true },
  { id: 'lunge', name: 'BARBELL LUNGE', equipment: 'barbell', lower: true },
  { id: 'shrug', name: 'BARBELL SHRUG', equipment: 'barbell' },
  { id: 'curl', name: 'BARBELL CURL', equipment: 'barbell' },
  { id: 'skull', name: 'SKULL CRUSHER', equipment: 'barbell' },
  // Dumbbell
  { id: 'db_bench', name: 'DB BENCH PRESS', equipment: 'dumbbell' },
  { id: 'db_press', name: 'DB SHOULDER PRS', equipment: 'dumbbell' },
  { id: 'db_row', name: 'DB ROW', equipment: 'dumbbell' },
  { id: 'db_curl', name: 'DB CURL', equipment: 'dumbbell' },
  { id: 'db_lateral', name: 'LATERAL RAISE', equipment: 'dumbbell' },
  { id: 'goblet', name: 'GOBLET SQUAT', equipment: 'dumbbell', lower: true },
  { id: 'db_lunge', name: 'DB LUNGE', equipment: 'dumbbell', lower: true },
  { id: 'split_squat', name: 'SPLIT SQUAT', equipment: 'dumbbell', lower: true },
  // Bodyweight (the weight is what is added: a belt or a vest)
  { id: 'pullup', name: 'PULL-UP', equipment: 'bodyweight' },
  { id: 'chinup', name: 'CHIN-UP', equipment: 'bodyweight' },
  { id: 'dip', name: 'DIP', equipment: 'bodyweight' },
  { id: 'pushup', name: 'PUSH-UP', equipment: 'bodyweight' },
  { id: 'inverted_row', name: 'INVERTED ROW', equipment: 'bodyweight' },
  { id: 'hanging_raise', name: 'HANGING LEG RAIS', equipment: 'bodyweight' },
  { id: 'back_ext', name: 'BACK EXTENSION', equipment: 'bodyweight', lower: true },
  { id: 'ab_wheel', name: 'AB WHEEL', equipment: 'bodyweight' },
  // Machines and cables
  { id: 'leg_press', name: 'LEG PRESS', equipment: 'machine', lower: true },
  { id: 'leg_curl', name: 'LEG CURL', equipment: 'machine', lower: true },
  { id: 'leg_ext', name: 'LEG EXTENSION', equipment: 'machine', lower: true },
  { id: 'calf_raise', name: 'CALF RAISE', equipment: 'machine', lower: true },
  { id: 'lat_pull', name: 'LAT PULLDOWN', equipment: 'cable' },
  { id: 'cable_row', name: 'CABLE ROW', equipment: 'cable' },
  { id: 'face_pull', name: 'FACE PULL', equipment: 'cable' },
  { id: 'pushdown', name: 'TRICEP PUSHDOWN', equipment: 'cable' },
];

const BY_ID = new Map(LIFTS.map((l) => [l.id, l]));

/** The lift, or a stand-in for an id this build doesn't know (a newer save). */
export function liftById(id: string): Lift {
  return BY_ID.get(id) ?? { id, name: id.toUpperCase().slice(0, 16), equipment: 'barbell' };
}

export function liftName(id: string): string {
  return liftById(id).name;
}

export function isKnownLift(id: string): boolean {
  return BY_ID.has(id);
}
