import openings from '../engine/openings/openings.json';
import { Chess } from '../engine/chess';
import { findOpening } from '../engine/findOpening';

it('finds every named position through the quick number', () => {
  const start: any = new Chess();
  const missed: string[] = [];
  for (const [key, name] of Object.entries(openings as Record<string, string>)) {
    const [pieces, turn] = key.split(' ');
    const chess: any = new Chess();
    chess.load(`${pieces} ${turn} - - 0 1`);
    const history = turn === 'b' ? [{ board: chess._board }] : [{ board: start._board }, { board: chess._board }];
    if (findOpening(history) !== name) missed.push(key);
  }
  expect(missed).toEqual([]);
});
