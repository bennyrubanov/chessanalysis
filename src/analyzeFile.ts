import { Chess } from '../engine/chess';
import { findOpening } from '../engine/findOpening';
import { gameChunks } from './fileReader';
import {
  GameWithMostMovesMetric,
  KDRatioMetric,
  KillStreakMetric,
  MateAndAssistMetric,
  MetadataMetric,
  MiscMoveFactMetric,
  MoveDistanceMetric,
  PieceLevelMoveInfoMetric,
  PromotionMetric,
} from './metrics';

/** Runs every statistic over the games in a file. Results are grouped by metric, as aggregate_analysis.ts reads them. */
export async function analyzeFile(path: string) {
  const chess = new Chess();
  const metadataMetric = new MetadataMetric(chess);
  const metrics = [
    new KDRatioMetric(),
    new KillStreakMetric(),
    new MateAndAssistMetric(),
    new PromotionMetric(),
    new MoveDistanceMetric(),
    new GameWithMostMovesMetric(),
    new PieceLevelMoveInfoMetric(),
    new MiscMoveFactMetric(),
  ];

  let games = 0;
  for await (const { moves, metadata } of gameChunks(path)) {
    if (games++ % 400 === 0) console.log(`ingested ${games} games`);
    // One replay for every metric. Repeated positions only matter for draws.
    const history = chess.historyGeneratorArr(moves, {
      trackRepetition: metadata.includes('[Result "1/2-1/2"]'),
    });
    for (const metric of metrics) metric.processGame(history, metadata);
    metadataMetric.processGame(history, metadata, findOpening(history));
  }

  const results = { 'Number of games analyzed': games };
  for (const metric of [...metrics, metadataMetric]) {
    results[metric.constructor.name] = metric.aggregate();
  }
  return results;
}
