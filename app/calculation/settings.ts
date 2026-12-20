import { defineSettings } from "../lib/levels";
import { DEFAULT_SETTINGS, sanitizeSettings, settingsKey, type Settings } from "./problems";

export const bestKey = (s: Settings) => `brain-dumbell:calculation-best:${settingsKey(s)}`;

/**
 * Two-number addition and subtraction against a 20 second clock, with one,
 * two or three digits per number. Every other mix of operations, number types
 * and time limits is a custom setup.
 */
export const calculationSettings = defineSettings({
  id: "calculation",
  presets: {
    easy: { ...DEFAULT_SETTINGS, digits: 1 },
    standard: DEFAULT_SETTINGS,
    hard: { ...DEFAULT_SETTINGS, digits: 3 },
  },
  sanitize: sanitizeSettings,
  bestKey,
});
