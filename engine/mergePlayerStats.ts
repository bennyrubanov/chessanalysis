import type { Side } from './metrics/metric';
import { mergeCheckmates } from './metrics/checkmates';
import { rivalsFrom } from './metrics/opponents';
import { mergeOutcomes } from './metrics/outcomes';
import { mergeSwings } from './metrics/swings';
import { PLAYER_STATS_VERSION } from './playerStats';
import { mergeReplays } from './replays';

const SIDES: Side[] = ['white', 'black'];
/** A tie can list every game. The pages show a few, and a saved page may not pass 1 MiB. */
const MAX_TIES = 100;
const TIED = ['maxKillStreakPiece', 'maxKillStreakGame', 'movesAndGamesWithMaxQueenCount', 'pieceThatMovedTheFurthest',
  'gameInWhichPieceMovedTheFurthest', 'uasWithMostMovesSingleGame', 'gamesWithUasMostMoves'];

/**
 * Adds together the player's own stats from every batch. Returns undefined when a batch lacks them or counted
 * differently, or when no game had a known side: a partial total must never be shown as the player's.
 */
export function mergePlayerStats(
  parts: (Record<string, any> | undefined)[],
  empty: (stats: Record<string, any>) => Record<string, any>,
  addPieces: (total: { data: Record<string, any> }, part: { data: Record<string, any> }) => void,
) {
  if (!parts.length || !parts.every(part => part?.version === PLAYER_STATS_VERSION)) return undefined;
  const { openings: _openings, outcomes: _outcomes, checkmates: _checkmates, replays: _replays, swings: _swings,
    opponents: _opponents, rivals: _rivals, ...rest } = parts[0];
  const you = empty(rest);
  // Opening names come from game text, so they never become object keys here.
  const openings = new Map<string, Record<Side, number[]>>();

  for (const part of parts) {
    for (const side of SIDES) {
      you.games[side] += part.games[side];
      for (const key of ['wins', 'draws', 'losses']) you.results[side][key] += part.results[side][key];
    }
    for (const key of ['games', 'player', 'opponent']) you.ratings[key] += part.ratings[key];
    you.bongcloudAppearances += part.bongcloudAppearances;
    for (const [square, n] of Object.entries<number>(part.capturesBySquare)) {
      you.capturesBySquare[square] = (you.capturesBySquare[square] ?? 0) + n;
    }
    for (const [name, record] of Object.entries<Record<Side, number[]>>(part.openings)) {
      const total = openings.get(name) ?? { white: [0, 0, 0], black: [0, 0, 0] };
      for (const side of SIDES) total[side] = total[side].map((n, i) => n + record[side][i]);
      openings.set(name, total);
    }
    addPieces({ data: you }, { data: part }); // After games, which the per-game averages divide by.
  }

  if (!you.games.white && !you.games.black) return undefined;
  you.version = PLAYER_STATS_VERSION;
  // One text field: as separate fields, hundreds of openings would use up the document's index entries.
  you.openings = JSON.stringify([...openings].map(([name, { white, black }]) => [name, ...white, ...black]));
  const outcomes = mergeOutcomes(parts.map(part => part.outcomes));
  if (outcomes) you.outcomes = outcomes;
  const checkmates = mergeCheckmates(parts.map(part => part.checkmates));
  if (checkmates) you.checkmates = checkmates;
  const replays = mergeReplays(parts.map(part => part.replays), { walk: you.distanceThatPieceMovedInTheGame, streak: you.maxKillStreak });
  if (Object.keys(replays).length) you.replays = replays;
  const swings = mergeSwings(parts.map(part => part.swings));
  if (swings) you.swings = swings;
  // Only the few rivals that are shown are kept: a long history has thousands of opponents.
  const rivals = rivalsFrom(parts.map(part => part.opponents));
  if (rivals) you.rivals = rivals;
  delete you.averagesMap; // The same numbers as averageNumMovesPerGameByPiece.
  for (const key of TIED) you[key] = you[key].slice(0, MAX_TIES);
  you.gameMaxCollectiveDistance.linkArray = you.gameMaxCollectiveDistance.linkArray.slice(0, MAX_TIES);
  return you;
}
