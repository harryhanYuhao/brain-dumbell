import { calculationSettings } from "./calculation/settings";
import { chordsSettings } from "./chords/settings";
import { codeBreakerSettings } from "./code-breaker/settings";
import { corsiSettings } from "./corsi/settings";
import { flankerSettings } from "./flanker/settings";
import { flashFieldSettings } from "./flash-field/settings";
import { goNoGoSettings } from "./go-no-go/settings";
import type { GameSettings } from "./lib/levels";
import { matrixSettings } from "./matrix/settings";
import { nbackSettings } from "./n-back/settings";
import { numberSenseSettings } from "./number-sense/settings";
import { pairsSettings } from "./pairs/settings";
import { paperFoldingSettings } from "./paper-folding/settings";
import { patternMemorySettings } from "./pattern-memory/settings";
import { polyrhythmSettings } from "./polyrhythm/settings";
import { rapidStreamSettings } from "./rapid-stream/settings";
import { rotationSettings } from "./rotation/settings";
import { schulteSettings } from "./schulte/settings";
import { seriesSettings } from "./series/settings";
import { shoppingListSettings } from "./shopping-list/settings";
import { snapshotSettings } from "./snapshot/settings";
import { splitRulesSettings } from "./split-rules/settings";
import { spotTheChangeSettings } from "./spot-the-change/settings";
import { stroopSettings } from "./stroop/settings";
import { symbolDigitSettings } from "./symbol-digit/settings";
import { timeSenseSettings } from "./time-sense/settings";
import { towerSettings } from "./tower/settings";
import { trackingSettings } from "./tracking/settings";
import { trailsSettings } from "./trails/settings";
import { twinLanesSettings } from "./twin-lanes/settings";
import { twinSteerSettings } from "./twin-steer/settings";
import { twoHandsSettings } from "./two-hands/settings";
import { twoSnakesSettings } from "./two-snakes/settings";
import { vigilanceSettings } from "./vigilance/settings";

/**
 * The difficulty levels of every game that has them, so pages that only read
 * best scores (the account page, a future leaderboard) can tell which level a
 * score was set on without loading the game. Pure data, safe on the server.
 */
export const GAME_SETTINGS: readonly GameSettings<unknown>[] = [
  nbackSettings,
  corsiSettings,
  patternMemorySettings,
  pairsSettings,
  snapshotSettings,
  shoppingListSettings,
  stroopSettings,
  flankerSettings,
  goNoGoSettings,
  schulteSettings,
  trackingSettings,
  rapidStreamSettings,
  spotTheChangeSettings,
  vigilanceSettings,
  symbolDigitSettings,
  trailsSettings,
  timeSenseSettings,
  flashFieldSettings,
  calculationSettings,
  seriesSettings,
  codeBreakerSettings,
  rotationSettings,
  towerSettings,
  numberSenseSettings,
  matrixSettings,
  paperFoldingSettings,
  twoHandsSettings,
  twinLanesSettings,
  twinSteerSettings,
  twoSnakesSettings,
  polyrhythmSettings,
  splitRulesSettings,
  chordsSettings,
];

const BY_ID = new Map(GAME_SETTINGS.map((game) => [game.id, game]));

/** A game's levels by the id in its storage keys; undefined if it has none. */
export function gameSettingsFor(id: string): GameSettings<unknown> | undefined {
  return BY_ID.get(id);
}
