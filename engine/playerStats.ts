import type { GameHistory, Metric, Side } from './metrics/metric';
import { CaptureLocationMetric, KDRatioMetric, KillStreakMetric, MateAndAssistMetric } from './metrics/captures';
import { CheckmateMetric } from './metrics/checkmates';
import { MoveDistanceMetric } from './metrics/distances';
import { MiscMoveFactMetric, PieceLevelMoveInfoMetric } from './metrics/moves';
import { OpponentMetric } from './metrics/opponents';
import { OutcomeMetric } from './metrics/outcomes';
import { PlayerRecordMetric } from './metrics/player';
import { PromotionMetric } from './metrics/promotions';
import { saveGame, type SavedReplays } from './replays';
import { SwingMetric } from './metrics/swings';

/** Raise when what is counted changes, so older batches are never added to newer ones. */
export const PLAYER_STATS_VERSION = 1;

/**
 * A second set of the same counters, limited to the pieces of the player whose page it is.
 * The replay is shared, so this adds counting but no extra replay. Games without a known side are left out.
 */
export function startPlayerStats() {
  const streaks = new KillStreakMetric(), distances = new MoveDistanceMetric();
  const metrics: Metric[] = [
    new CaptureLocationMetric(), new KDRatioMetric(), streaks, new MateAndAssistMetric(),
    new PromotionMetric(1), distances, new PieceLevelMoveInfoMetric(), new MiscMoveFactMetric(),
    new OutcomeMetric(), new CheckmateMetric(), new SwingMetric(), new OpponentMetric(),
  ];
  const record = new PlayerRecordMetric();
  const replays: SavedReplays = {};
  return {
    add(history: GameHistory, metadata: string[], side: Side | null | undefined, opening?: string) {
      if (!side) return;
      const walk = distances.pieceMaxes.distance, streak = streaks.maxKillStreak;
      for (const metric of metrics) metric.processGame(history, metadata, side);
      // Keep the moves of the games behind two records, so a page can replay them.
      if (distances.pieceMaxes.distance > walk) {
        replays.walk = saveGame(history, metadata, distances.pieceMaxes.uasArray[0], distances.pieceMaxes.distance);
      }
      if (streaks.maxKillStreak > streak) {
        replays.streak = saveGame(history, metadata, streaks.maxKillStreakPiece[0], streaks.maxKillStreak);
      }
      record.processGame(history, metadata, side, opening);
    },
    results(): Record<string, any> {
      return Object.assign({ version: PLAYER_STATS_VERSION }, ...metrics.map(m => m.aggregate()), record.aggregate(), { replays });
    },
  };
}
