import { createSettingsStore } from "../lib/settings-store";
import { calculationSettings } from "./settings";

export const settingsStore = createSettingsStore(calculationSettings);

export const useSettings = settingsStore.useValue;
export const saveSettings = settingsStore.save;
