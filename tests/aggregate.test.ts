import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { aggregateResults } from '../src/aggregate_analysis';
import { analyzeFile } from '../src/analyzeFile';

// The whole dataset is analyzed in batches. Adding batches together must give what one run over every game gives.
describe('aggregateResults', () => {
  let whole: any;
  let merged: any;
  const dir = mkdtempSync(join(tmpdir(), 'aggregate-'));

  beforeAll(async () => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'table').mockImplementation(() => {});
    const analyze = async (name: string, games: string[]) => {
      const path = join(dir, name);
      writeFileSync(path, games.join('\n') + '\n');
      return analyzeFile(path);
    };
    const games = readFileSync('data/10.10.23_test_set', 'utf8').split(/\n(?=\[Event )/);
    // Repeating a batch makes a tie for every single-game record.
    const batches = [games.slice(0, 50), games.slice(50), games.slice(50)];
    whole = await analyze('whole.pgn', batches.flat());
    const results = {};
    for (const [i, batch] of batches.entries()) results[i] = await analyze(`${i}.pgn`, batch);
    writeFileSync(join(dir, 'results.json'), JSON.stringify(results));
    merged = await aggregateResults(join(dir, 'results.json'));
  });

  afterAll(() => {
    rmSync(dir, { recursive: true });
    jest.restoreAllMocks();
  });

  it('counts every game once', () => {
    expect(merged.totalGamesAnalyzed).toBe(whole['Number of games analyzed']);
    expect(merged.totalGamesAnalyzed).toBe(266);
  });

  it('adds up distances and averages them over every game', () => {
    const distances = whole.MoveDistanceMetric;
    expect(merged.totalDistByPiece).toEqual(distances.totalDistancesByPiece);
    for (const uas in distances.avgDistancesByPiece) {
      expect(merged.avgDistByPiece[uas].avgDistance).toBeCloseTo(distances.avgDistancesByPiece[uas].avgDistance, 10);
    }
    expect(merged.maxAvgDistance).toBeCloseTo(distances.maxAvgDistance, 10);
    expect(merged.pieceMaxAvgDist).toEqual([distances.pieceWithHighestAvg]);
    expect(merged.minAvgDistance).toBeCloseTo(distances.minAvgDistance, 10);
    expect(merged.pieceMinAvgDist).toEqual([distances.pieceWithLowestAvg]);
  });

  it('adds up moves and averages them over every game', () => {
    const moves = whole.PieceLevelMoveInfoMetric;
    expect(merged.totalMovesByPiece).toEqual(moves.totalMovesByPiece);
    expect(merged.highestAverageMoves).toBeCloseTo(moves.highestAverageMoves, 10);
  });

  it('finds the player with the most games when they are split between batches', () => {
    expect(merged.mostGamesPlayedByPlayer).toBe(whole.MetadataMetric.mostGamesPlayed);
    expect([...merged.playerMostGames].sort()).toEqual([...whole.MetadataMetric.playerMostGames].sort());
  });

  it('keeps ties from later batches as flat lists', () => {
    const moves = whole.PieceLevelMoveInfoMetric;
    const distances = whole.MoveDistanceMetric;
    expect(merged.singleGameMaxMoves).toBe(moves.uasSingleGameMaxMoves);
    expect(merged.pieceSingleGameMaxMoves).toEqual(moves.uasWithMostMovesSingleGame);
    expect(merged.gameSingleGameMaxMoves).toEqual(moves.gamesWithUasMostMoves);
    expect(merged.gameMostMoves).toEqual(whole.GameWithMostMovesMetric.gameWithMostMoves);
    expect(merged.pieceMaxDistSingleGame).toEqual(distances.pieceThatMovedTheFurthest);
    expect(merged.gameMaxCollectiveDist.games).toEqual(distances.gameMaxCollectiveDistance.linkArray);
    expect(merged.maxNumQueens).toBe(whole.PromotionMetric.maxNumQueens);
    const games = (list: { game: string }[]) => [...new Set(list.map(({ game }) => game))].sort();
    expect(games(merged.movesAndGamesMaxQueens)).toEqual(games(whole.PromotionMetric.movesAndGamesWithMaxQueenCount));
  });

  it('counts a draw as half a win for each side in the opening ratio', () => {
    const expected = whole.MetadataMetric.openings;
    for (const name in expected) {
      expect([name, merged.openings[name].whiteToBlackWinRatio]).toEqual([name, expected[name].whiteToBlackWinRatio]);
    }
  });
});
