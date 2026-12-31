'use strict';
// Adds batches from scripts/analyze-dataset.cjs together into one batch of the same shape:
//   node scripts/merge-batches.cjs batches.jsonl [more.jsonl.xz ...] > merged.json
// Averages, ratios and "highest" pieces are left out, because whoever shows them works them out from these totals.
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { createReadStream } = require('node:fs');
const { createInterface } = require('node:readline');

const GAMES = 'Number of games analyzed';
const SUMS = new Set([
  GAMES, 'capturesBySquare', 'KDMap', 'KDValuesMap', 'mateAndAssistMap', 'matedCounts', 'promotedToTotals', 'uasPromotingPieces',
  'totalDistancesByPiece', 'totalMovesByPiece', 'gamesWithNoCastling', 'queenKingCastlingCounts', 'ratingSum', 'ratingDiffSum',
  'gameTypeStats', 'gameTimeControlStats', 'openings', 'bongcloudAppearances', 'gameEndings', 'numberGamesAnalyzedForRatings',
  'enPassantMovesCount', 'totalNumPiecesKnightHopped', 'totalCollectiveDistance',
]);
// Each record, with the lists that name the games or pieces holding it.
const RECORDS = {
  maxKillStreak: ['maxKillStreakPiece', 'maxKillStreakGame'],
  maxNumQueens: ['movesAndGamesWithMaxQueenCount'],
  distanceThatPieceMovedInTheGame: ['pieceThatMovedTheFurthest', 'gameInWhichPieceMovedTheFurthest'],
  gameWithMostMovesNumMoves: ['gameWithMostMoves'],
  uasSingleGameMaxMoves: ['uasWithMostMovesSingleGame', 'gamesWithUasMostMoves'],
  largestRatingDiff: ['largestRatingDiffGame'],
};
const LISTS = new Set(Object.values(RECORDS).flat());
const LEFT_OUT = new Set([
  'maxKDRatio', 'pieceWithHighestKDRatio', 'KDRatios', 'KDRatiosValues', 'pieceWithHighestKDRatioValues', 'pieceWithHighestAvg',
  'maxAvgDistance', 'pieceWithLowestAvg', 'minAvgDistance', 'avgDistancesByPiece', 'averageNumMovesPerGameByPiece',
  'pieceHighestAverageMoves', 'highestAverageMoves', 'averagesMap', 'averagePlayerRating', 'averageRatingDiff',
  'mostGamesPlayed', 'playerMostGames', 'playerCounts', 'you', 'trophies', 'community',
]);

function addNumbers(total, part) {
  for (const [key, value] of Object.entries(part)) {
    if (key === 'whiteToBlackWinRatio') continue;
    if (typeof value === 'number') {
      total[key] = (total[key] ?? 0) + value;
      // An opening's drawn game counts as half a win for each side.
      if (!Number.isSafeInteger(total[key] * 2)) throw new Error(`${key} cannot be added exactly: ${total[key]}`);
    } else addNumbers(total[key] ??= {}, value);
  }
}

function addBatch(total, batch) {
  for (const [key, value] of Object.entries(batch)) {
    if (SUMS.has(key)) addNumbers(total, { [key]: value });
    else if (RECORDS[key]) {
      const lists = RECORDS[key];
      if (!(value <= total[key])) {
        total[key] = value;
        for (const list of lists) total[list] = [...batch[list]];
      } else if (value === total[key]) for (const list of lists) for (const item of batch[list]) total[list].push(item);
    } else if (key === 'killStreakMap') {
      total[key] ??= {};
      for (const [piece, { killStreaks }] of Object.entries(value)) {
        total[key][piece] = { killStreaks: Math.max(killStreaks, total[key][piece]?.killStreaks ?? 0) };
      }
    } else if (key === 'gameMaxCollectiveDistance') {
      const best = total[key];
      if (!(value.distance <= best?.distance)) total[key] = { distance: value.distance, linkArray: [...value.linkArray] };
      else if (value.distance === best.distance) best.linkArray.push(...value.linkArray);
    } else if (LEFT_OUT.has(key)) {
      // chessis.fun fills these maps in again, but expects them to be there.
      if (value && typeof value === 'object' && !Array.isArray(value) && !['you', 'trophies', 'community'].includes(key)) total[key] = {};
    } else if (!LISTS.has(key)) throw new Error(`Don't know how to add ${key}`);
  }
  return total;
}

async function* readBatches(files) {
  for (const file of files) {
    const xz = file.endsWith('.xz') && spawn('xz', ['-dc', file], { stdio: ['ignore', 'pipe', 'inherit'] });
    const closed = xz && once(xz, 'close');
    for await (const line of createInterface({ input: xz ? xz.stdout : createReadStream(file) })) {
      const batch = JSON.parse(line);
      if (batch[GAMES]) yield batch; // The last line lists the most active players instead.
    }
    if (xz && (await closed)[0] !== 0) throw new Error(`xz could not read ${file}`);
  }
}

async function main(files) {
  const total = {};
  for await (const batch of readBatches(files)) addBatch(total, batch);
  if (!total[GAMES]) throw new Error('No games');
  process.stdout.write(JSON.stringify(total) + '\n');
}

if (require.main === module) main(process.argv.slice(2)).catch(error => { console.error(error); process.exit(1); });
module.exports = { addBatch };
