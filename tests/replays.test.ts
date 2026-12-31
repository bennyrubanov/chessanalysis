import analyze from '../engine/analyze';
import { mergeReplays, readGame } from '../engine/replays';

const pgn = (moves: string, side: string) => ['[Event "Casual game"]', `[PlayerSide "${side}"]`, '[Site "https://lichess.org/abc"]',
  '[White "Ann"]', '[Black "Bob"]', '[Result "1/2-1/2"]', '[WhiteElo "1500"]', '[BlackElo "1500"]', '[TimeControl "180+0"]',
  '[ECO "A00"]', '[Termination "Normal"]', '', `1. ${moves}`].join('\n');
const MOVES = 'a4 h5 a5 h4 a6 h3 axb7 hxg2 bxa8=N gxh1=Q';

describe('replays', () => {
  it("keeps the whole game behind the player's own records", async () => {
    const { you } = await analyze([pgn(MOVES, 'black')], {}) as any;
    const game = readGame(you.replays.walk);
    // h7 to h5, h4, h3, g2 and h1 is six squares.
    expect(game).toMatchObject({ link: 'https://lichess.org/abc', white: 'Ann', black: 'Bob', piece: 'ph', count: 6 });
    expect(game.san.join(' ')).toBe(MOVES);
    expect(game.moves.slice(-2)).toEqual(['b7a8n', 'g2h1q']);
    expect(readGame(you.replays.streak).count).toBe(you.maxKillStreak);
  });

  it('has no replay when the batch with the record has none', () => {
    const save = (count: number) => JSON.stringify({ link: '', white: 'A', black: 'B', piece: 'NB', count, moves: 'e2e4', san: 'e4' });
    expect(mergeReplays([undefined, { walk: save(5), streak: save(2) }], { walk: 9, streak: 2 })).toEqual({ streak: save(2) });
  });
});
