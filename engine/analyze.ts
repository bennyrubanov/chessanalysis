import { Chess } from './chess';
import { gameChunks } from './fileReader';
import { CaptureLocationMetric, KDRatioMetric, MateAndAssistMetric, KillStreakMetric } from './metrics/captures';
import { MoveDistanceMetric } from './metrics/distances';
import { MetadataMetric } from './metrics/misc';
import {
  GameWithMostMovesMetric,
  PieceLevelMoveInfoMetric,
  MiscMoveFactMetric,
} from './metrics/moves';
import { PromotionMetric } from './metrics/promotions';
import { playerSide, startRun, toGame, type Analysis } from './community/kit';
import { findOpening } from './findOpening';
import { startPlayerStats } from './playerStats';
import { startTrophies } from './trophies';

export class InvalidGameError extends Error {}

/**
 * Analyzes a collection of games and updates progress asynchronously.
 * @param games An array of game data in string format.
 * @param onProgressUpdate A callback function to update the progress of game analysis.
 * @param skipUnplayable Leave out games that cannot be replayed instead of rejecting all of them.
 * @param analyses Contributed analyses to run as well. They come from the caller, so the engine never depends on them.
 * @returns A promise that resolves with the analysis results, or null when every game was left out.
 */
export default async function main(games: string[], cancellationToken: any, onProgressUpdate?: (processed: number, total: number) => void, skipUnplayable = false, analyses: readonly Analysis[] = []) {
  let analyzedGames = 0;
  let totalGames = games.length;

  const updateProgress = () => {
    analyzedGames++;
    if (onProgressUpdate) {
      onProgressUpdate(analyzedGames, totalGames);
    }
  };

  return gameIterator(games, cancellationToken, updateProgress, skipUnplayable, analyses);
}

/**
 * Iterates over each game, applying various metrics to analyze the game data.
 * @param games An array of games to be analyzed.
 * @param onProgressUpdate A callback function to report the progress of analysis.
 */
async function gameIterator(games, cancellationToken: any, updateProgress: () => void, skipUnplayable: boolean, analyses: readonly Analysis[]) {
  const cjsmin = new Chess();

  const gamesGenerator = gameChunks(games);

  const kdRatioMetric = new KDRatioMetric();
  const killStreakMetric = new KillStreakMetric();
  const mateAndAssistMetric = new MateAndAssistMetric();
  const promotionMetric = new PromotionMetric();
  const moveDistanceMetric = new MoveDistanceMetric();
  const gameWithMostMovesMetric = new GameWithMostMovesMetric();
  const pieceLevelMoveInfoMetric = new PieceLevelMoveInfoMetric();
  const metadataMetric = new MetadataMetric(cjsmin);
  const miscMoveFactMetric = new MiscMoveFactMetric();
  const metrics = [
    new CaptureLocationMetric(),
    kdRatioMetric,
    killStreakMetric,
    mateAndAssistMetric,
    promotionMetric,
    moveDistanceMetric,
    gameWithMostMovesMetric,
    pieceLevelMoveInfoMetric,
    metadataMetric,
    miscMoveFactMetric,
  ];

  // Contributed analyses. One that fails is left out and never affects the site's own metrics.
  const player = startPlayerStats();
  const trophies = startTrophies();
  const community = startRun(analyses, (id, error) => console.error(`Community analysis ${id} stopped:`, error));

  let gameCounter = 0;
  const totalGames = games.length; // Assuming `games` is an array of game data
  console.log(`Beginning analysis of ${totalGames} games.`)

  for await (const { moves, metadata } of gamesGenerator) {
    // Yield often enough to handle cancellation without scheduling a timer per game.
    if (gameCounter % 16 === 0) await new Promise(resolve => typeof setImmediate === 'function' ? setImmediate(resolve) : setTimeout(resolve, 0));

    if (cancellationToken.isCancelled) {
      console.log('Analysis cancelled, exiting...');
      return { 'Number of games analyzed': 0 };
    }
    // Replay first, so an unplayable game never leaves a half-updated metric.
    let history: ReturnType<Chess['historyGeneratorArr']>;
    try {
      history = cjsmin.historyGeneratorArr(moves, {
        trackRepetition: metadata.includes('[Result "1/2-1/2"]'),
      });
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('Invalid move in PGN')) {
        if (skipUnplayable) continue;
        throw new InvalidGameError('Unplayable PGN');
      }
      throw error;
    }
    if (!history.length) {
      if (skipUnplayable) continue;
      throw new InvalidGameError('Game contains no playable moves');
    }
    const opening = findOpening(history);
    for (const metric of metrics) {
      if (metric instanceof MetadataMetric) {
        metric.processGame(history, metadata, opening);
      } else {
        metric.processGame(history, metadata);
      }
    }
    player.add(history, metadata, playerSide(metadata), opening);
    trophies.add(history, metadata, playerSide(metadata), () => cjsmin.isStalemate());
    if (analyses.length) community.add(toGame(history, metadata));
    gameCounter++;
    updateProgress();
  }
  if (gameCounter !== totalGames && !skipUnplayable) throw new InvalidGameError('Incomplete PGN batch');
  if (!gameCounter) return null; // every game was left out
  const results = { 'Number of games analyzed': gameCounter };
  for (const metric of metrics) Object.assign(results, metric.aggregate());
  Object.assign(results, { you: player.results(), trophies: trophies.results(), community: community.results() });
  return results;
}
