// Scene routing. Scenes call these instead of importing each other, and main.ts hands
// over the SceneManager once at boot.
import type { SceneManager } from '../engine/scene';
import type { Finished } from '../meta';
import { BootScene } from './BootScene';
import { ConfirmOverlay, type ConfirmData } from './ConfirmOverlay';
import { CustomScene } from './CustomScene';
import { EntryOverlay, type EntryData } from './EntryOverlay';
import { HistoryScene } from './HistoryScene';
import { HomeScene } from './HomeScene';
import { LiftPickerOverlay, type LiftPickerData } from './LiftPickerOverlay';
import { NumPadOverlay, type NumPadData } from './NumPadOverlay';
import { ProgramScene } from './ProgramScene';
import { ResultsScene } from './ResultsScene';
import { SettingsOverlay } from './SettingsOverlay';
import { SlotOverlay, type SlotData } from './SlotOverlay';
import { StartWeightsScene, type StartWeightsData } from './StartWeightsScene';
import { WeightOverlay, type WeightData } from './WeightOverlay';
import { WorkoutScene } from './WorkoutScene';

let sm: SceneManager | null = null;

export function initFlow(scenes: SceneManager): void {
  sm = scenes;
}

function scenes(): SceneManager {
  if (!sm) throw new Error('initFlow() has not been called');
  return sm;
}

export const flow = {
  boot: (): void => scenes().replace(new BootScene()),
  /** The home screen: Brick, the streak and the next workout. */
  home: (): void => scenes().replace(new HomeScene()),
  /** The workout in progress (opened or started from the save). */
  workout: (): void => scenes().replace(new WorkoutScene()),
  results: (data: Finished): void => scenes().replace(new ResultsScene(), data),
  history: (): void => scenes().replace(new HistoryScene()),
  programs: (): void => scenes().replace(new ProgramScene()),
  startWeights: (data: StartWeightsData): void => scenes().replace(new StartWeightsScene(), data),
  custom: (): void => scenes().replace(new CustomScene()),
  /** Overlays push over the current scene, which keeps rendering underneath, frozen. */
  weight: (data: WeightData): void => scenes().push(new WeightOverlay(), data),
  entry: (data: EntryData): void => scenes().push(new EntryOverlay(), data),
  liftPicker: (data: LiftPickerData): void => scenes().push(new LiftPickerOverlay(), data),
  slot: (data: SlotData): void => scenes().push(new SlotOverlay(), data),
  confirm: (data: ConfirmData): void => scenes().push(new ConfirmOverlay(), data),
  settings: (): void => scenes().push(new SettingsOverlay()),
  /** The number pad, over start weights or the weight overlay: a weight typed, not stepped. */
  numPad: (data: NumPadData): void => scenes().push(new NumPadOverlay(), data),
  closeOverlay: (): void => scenes().pop(),
};
