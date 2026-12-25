import analyze, { InvalidGameError } from '../engine/analyze';
import { Chess } from '../engine/chess';
import { positionKey } from '../engine/findOpening';
import { KDRatioMetric } from '../engine/metrics/captures';
import { CheckmateMetric, mergeCheckmates, noCheckmates } from '../engine/metrics/checkmates';
import { mergeOutcomes } from '../engine/metrics/outcomes';
import openings from '../engine/openings/openings.json';
import { analyzeFile } from '../src/analyzeFile';
const { build } = require('../../scripts/build-openings.cjs');

const game = (moves: string, result = '1-0', extra: string[] = []) =>
  ['[Event "Rated Blitz game"]', '[Site "https://lichess.org/test"]', '[White "A"]', '[Black "B"]',
    `[Result "${result}"]`, '[TimeControl "180+0"]', '[Termination "Normal"]', ...extra, '', '1. ' + moves].join('\n');
const run = (...games: string[]): Promise<any> => analyze(games, {});
const shuffle = 'Nf3 Nf6 Ng1 Ng8 ';

beforeAll(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

describe('shared statistics', () => {
  it('counts games where nobody castled', async () => {
    const castled = 'e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O Nf6';
    const { gamesWithNoCastling, queenKingCastlingCounts } = await run(game('e4 e5'), game(castled), game('d4 d5'));
    expect(gamesWithNoCastling).toBe(2);
    expect(queenKingCastlingCounts).toEqual({ blackKing: 0, blackQueen: 0, whiteKing: 1, whiteQueen: 0 });
  });

  it('gives every game exactly one ending', async () => {
    const draw = '1/2-1/2';
    const { gameEndings } = await run(
      game(shuffle.repeat(2), draw),
      game(shuffle.repeat(25), draw),
      game('e4 e5', draw),
      game('e4 e5', draw, ['[DrawReason "agreement"]']),
      game('f3 e5 2. g4 Qh4#', '0-1')
    );
    expect(Object.values<number>(gameEndings).reduce((a, b) => a + b, 0)).toBe(5);
    expect(gameEndings['threefold repetition']).toBe(1);
  });

  it('names the opening from the position, not the ECO tag', async () => {
    const { openings } = await run(game('d4 e6 2. Nf3 d5 3. e3 c5 4. Bb5+ Bd7', '1-0', ['[ECO "A43"]']));
    expect(Object.keys(openings)).toEqual(['Horwitz Defense']);
  });

  it("counts a player's own pieces separately", async () => {
    const { you } = await run(game('f3 e5 2. g4 Qh4#', '0-1', ['[PlayerSide "black"]']));
    expect(you.games).toEqual({ white: 0, black: 1 });
    expect(you.results.black.wins).toBe(1);
  });

  it("keeps a player's wins apart from their losses, and adds batches up", async () => {
    // White castles, captures twice (once en passant), checks once, and wins.
    const win = game('e4 a6 e5 d5 exd6 cxd6 Nf3 Bg4 Bb5+ axb5 O-O Bxf3 Qxf3 h6', '1-0', ['[PlayerSide "white"]', '[BlackElo "1700"]']);
    const loss = game('e4 d5 exd5 Qxd5 Nc3 Qxd2+ Qxd2 a6', '1-0', ['[PlayerSide "black"]', '[WhiteElo "1500"]']);
    const draw = game('e4 e5', '1/2-1/2', ['[PlayerSide "white"]']);
    const { outcomes } = (await run(win, loss, draw)).you;
    expect(outcomes.wins).toMatchObject({ games: 1, castled: 1, moves: 7, captures: 2, checks: 1, enPassants: 1, opponentRating: 1700 });
    expect(outcomes.losses).toMatchObject({ games: 1, castled: 0, moves: 4, captures: 2, queensLost: 1, opponentRating: 1500 });

    const parts = await Promise.all([run(win), run(loss, draw)]);
    expect(mergeOutcomes(parts.map(part => part.you.outcomes))).toEqual(outcomes);
    expect(mergeOutcomes([outcomes, undefined])).toBeUndefined();
  });

  it('counts mates by the player, their color and the piece, and adds batches up', async () => {
    const gave = game('f3 e5 g4 Qh4#', '0-1', ['[PlayerSide "black"]']);
    const suffered = game('e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Qe2 Ngf6 Nd6#', '1-0', ['[PlayerSide "black"]']);
    const expected = noCheckmates();
    expected.gave.black.q = 1;
    expected.suffered.black.n = 1;
    expect((await run(gave, suffered)).you.checkmates).toEqual(expected);

    const parts = await Promise.all([run(gave), run(suffered)]);
    expect(mergeCheckmates(parts.map(part => part.you.checkmates))).toEqual(expected);
    expect(mergeCheckmates([expected, undefined])).toBeUndefined();
  });

  it('counts a mate by a promoting pawn for the piece it became', () => {
    const metric = new CheckmateMetric();
    metric.processGame([{ move: { originalString: 'b8=Q#', color: 'w', piece: 'p', promotion: 'q' } }] as any, [], 'black');
    expect(metric.aggregate().checkmates.suffered.black).toMatchObject({ q: 1, p: 0 });
  });

  it('ties pieces on the value of what they took, not on how often', () => {
    const metric = new KDRatioMetric();
    metric.KDValuesMap.ra = { valueKills: 9, deaths: 1 };
    metric.KDValuesMap.rh = { valueKills: 18, deaths: 2 };
    metric.KDValuesMap.nb = { valueKills: 3, deaths: 1 };
    expect(metric.aggregate().pieceWithHighestKDRatioValues.sort()).toEqual(['ra', 'rh']);
  });

  it('rejects games it cannot replay, or leaves them out when asked', async () => {
    const broken = game('e4 e5 2. Ke5');
    await expect(run(broken)).rejects.toThrow(InvalidGameError);
    const kept: any = await analyze([broken, game('e4 e5')], {}, undefined, true);
    expect(kept['Number of games analyzed']).toBe(1);
  });

  it('runs the analyses it is given and none of its own', async () => {
    const count = { id: 'moves', version: 1, game: ({ moves }, tally) => tally.count('moves', moves.length) } as any;
    const { community }: any = await analyze([game('e4 e5')], {}, undefined, false, [count]);
    expect(community.moves.counts).toEqual({ moves: 2 });
    expect((await run(game('e4 e5'))).community).toEqual({});
  });

  it('keeps openings.json in step with the Lichess lists', () => {
    const built = build({ Chess, positionKey });
    expect(openings).toEqual(built.names);
    expect(built.longest).toBe(36); // LONGEST_LINE in findOpening.ts
  });

  it('gives the same totals when reading a file', async () => {
    const results: any = await analyzeFile('data/10.10.23_test_set');
    expect(results['Number of games analyzed']).toBe(158);
    expect(results.PieceLevelMoveInfoMetric.gamesWithNoCastling).toBe(20);
    const endings = Object.values<number>(results.MetadataMetric.gameEndings);
    expect(endings.reduce((a, b) => a + b, 0)).toBe(158);
  });
});
