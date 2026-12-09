import { expect, test } from '@playwright/test';
import {
  collectErrors,
  findItem,
  Finger,
  items,
  streak,
  tapInWorkout,
  tapItem,
  waitForScene,
} from './helpers';

// A session by touch, through `window.__scene` only. `?mute` keeps it silent and `?save=`
// boots a throwaway in-memory save, so the stored one is never touched. The same paths run
// headless in src/scenes/session.test.ts, which also checks that every screen fits.

test('boots to home without errors', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?mute');
  await waitForScene(page, 'HomeScene');
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
});

for (const h of [400, 520]) {
  test(`fresh install to a logged workout at h ${h}: pick 5×5, mark every set, finish`, async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.goto(`/?mute&save=fresh&h=${h}`);
    await waitForScene(page, 'HomeScene');

    // No program yet: START reads PICK A PROGRAM.
    await tapItem(page, 'HomeScene', 'start');
    await waitForScene(page, 'ProgramScene');
    await tapItem(page, 'ProgramScene', 'p:5x5');
    await waitForScene(page, 'StartWeightsScene');
    await tapItem(page, 'StartWeightsScene', 'start');
    await waitForScene(page, 'HomeScene');
    await tapItem(page, 'HomeScene', 'start');
    await waitForScene(page, 'WorkoutScene');

    // Workout A: squat, bench and row, 5 sets each. One tap per circle marks it made.
    await findItem(page, 'WorkoutScene', 's0_0');
    const circles = (await items(page, 'WorkoutScene'))
      .map((i) => i.id)
      .filter((id) => /^s\d+_\d+$/.test(id));
    expect(circles).toHaveLength(15);
    const finger = await Finger.on(page);
    for (const id of circles) await tapInWorkout(page, finger, id);

    // Every set marked: FINISH asks nothing.
    await tapItem(page, 'WorkoutScene', 'finish');
    await waitForScene(page, 'ResultsScene');
    await page.waitForTimeout(1500);
    await tapItem(page, 'ResultsScene', 'home');
    await waitForScene(page, 'HomeScene');
    expect(await streak(page)).toBe(1);

    await tapItem(page, 'HomeScene', 'history');
    await waitForScene(page, 'HistoryScene');
    const rows = (await items(page, 'HistoryScene')).filter((i) => i.id.startsWith('e'));
    expect(rows).toHaveLength(1);
    await tapItem(page, 'HistoryScene', rows[0]?.id ?? '');
    await waitForScene(page, 'EntryOverlay');
    await tapItem(page, 'EntryOverlay', 'close');
    await waitForScene(page, 'HistoryScene');
    await tapItem(page, 'HistoryScene', 'back');
    await waitForScene(page, 'HomeScene');

    expect(errors).toEqual([]);
  });
}

test('resume a workout in progress and finish it with sets empty: the question appears', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto('/?mute&save=lifting');
  await waitForScene(page, 'HomeScene');

  // `lifting` has 30 workouts logged and one in progress with two sets marked.
  await tapItem(page, 'HomeScene', 'history');
  await waitForScene(page, 'HistoryScene');
  const before = (await items(page, 'HistoryScene')).filter((i) => i.id.startsWith('e'));
  expect(before).toHaveLength(30);
  await tapItem(page, 'HistoryScene', 'back');
  await waitForScene(page, 'HomeScene');

  // START reads RESUME and opens the same workout.
  await tapItem(page, 'HomeScene', 'start');
  await waitForScene(page, 'WorkoutScene');
  await tapItem(page, 'WorkoutScene', 'finish');
  await waitForScene(page, 'ConfirmOverlay');
  // Focus starts on the safe answer; FINISH logs it with the empty sets skipped.
  await tapItem(page, 'ConfirmOverlay', 'yes');
  await waitForScene(page, 'ResultsScene');
  await page.waitForTimeout(1000);
  await tapItem(page, 'ResultsScene', 'home');
  await waitForScene(page, 'HomeScene');

  await tapItem(page, 'HomeScene', 'history');
  await waitForScene(page, 'HistoryScene');
  const after = (await items(page, 'HistoryScene')).filter((i) => i.id.startsWith('e'));
  expect(after).toHaveLength(31);
  // Newest first: the new entry heads the list and wasn't there before.
  const ids = new Set(before.map((i) => i.id));
  expect(ids.has(after[0]?.id ?? '')).toBe(false);

  expect(errors).toEqual([]);
});
