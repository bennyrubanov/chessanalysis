import { Readable } from 'stream';
const { batches, count } = require('../../scripts/analyze-dataset.cjs');

const game = (n: number) => `[Event "Game ${n}"]\n[Site "https://lichess.org/${n}"]\n\n1. e4 { [Event ] } 1... e5 1-0\n\n`;
const file = Array.from({ length: 7 }, (_, n) => game(n)).join('');
const split = async (size: number, limit: number) => {
  const all: { games: number; pgn: Uint8Array }[] = [];
  for await (const batch of batches(Readable.from([Buffer.from(file.slice(0, 50)), Buffer.from(file.slice(50))]), size, limit)) all.push(batch);
  return all;
};

it('cuts a dataset into batches of whole games without losing any', async () => {
  const all = await split(3, Infinity);
  expect(all.map(batch => batch.games)).toEqual([3, 3, 1]);
  expect(all.map(batch => count(Buffer.from(batch.pgn)))).toEqual([3, 3, 1]);
  expect(Buffer.concat(all.map(batch => batch.pgn)).toString()).toBe(file);
});

it('stops at the number of games asked for', async () => {
  expect((await split(3, 5)).map(batch => batch.games)).toEqual([3, 2]);
});
