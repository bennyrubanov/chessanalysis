import analyze from '../engine/analyze';
const { addBatch } = require('../../scripts/merge-batches.cjs');

const game = (n: number, moves: string, result: string) => [
  '[Event "Rated Blitz game"]', `[Site "https://lichess.org/${n}"]`, `[White "A${n}"]`, '[Black "B"]', `[Result "${result}"]`,
  `[WhiteElo "${1500 + n}"]`, '[BlackElo "1500"]', '[TimeControl "180+0"]', '[ECO "A00"]', '[Termination "Normal"]', '', `${moves} ${result}`,
].join('\n');
const games = [
  game(1, '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6', '1-0'),
  game(2, '1. f3 e5 2. g4 Qh4#', '0-1'),
  game(3, '1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5', '1/2-1/2'),
  game(4, '1. f3 e5 2. g4 Qh4#', '0-1'),
];

it('adds batches into what one batch of all the games gives', async () => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  const run = async (part: string[]) => JSON.parse(JSON.stringify(await analyze(part, {})));
  const total = addBatch(addBatch({}, await run(games.slice(0, 2))), await run(games.slice(2)));
  expect(total['Number of games analyzed']).toBe(4);
  // The same totals, once averages are left out of the single batch too.
  expect(total).toEqual(addBatch({}, await run(games)));
});

it('refuses a statistic it does not know how to add', () => {
  expect(() => addBatch({}, { somethingNew: 1 })).toThrow('somethingNew');
});
