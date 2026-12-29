'use strict';
// Reads real games from standard input twice, the quick way and with the full list of legal moves, and fails on any difference.
//   zstd -dc <file>.pgn.zst | node scripts/check-move-reading.cjs 100000
// Run `npm run build` first.
const { Worker, isMainThread, parentPort } = require('node:worker_threads');
const { availableParallelism } = require('node:os');
const { batches } = require('./analyze-dataset.cjs');

async function main() {
  const workers = Array.from({ length: availableParallelism() }, () => new Worker(__filename));
  const free = [...workers];
  const waiting = [];
  const total = { games: 0, moves: 0, different: 0 };
  for (const worker of workers) worker.on('message', result => {
    for (const key in total) total[key] += result[key];
    for (const line of result.examples) console.log(line);
    free.push(worker);
    waiting.shift()?.();
  });
  for await (const { pgn } of batches(process.stdin, 2000, Number(process.argv[2] ?? Infinity))) {
    if (!free.length) await new Promise(resolve => waiting.push(resolve));
    free.pop().postMessage(pgn);
  }
  while (free.length < workers.length) await new Promise(resolve => waiting.push(resolve));
  console.log(`${total.games} games, ${total.moves} moves, ${total.different} games read differently`);
  process.exit(total.different || !total.games ? 1 : 0);
}

if (isMainThread) main().catch(error => { console.error(error); process.exit(1); });
else {
  const { Chess } = require('../dist/engine/chess');
  const { gameChunks } = require('../dist/engine/fileReader');
  const quick = new Chess();
  const slow = new Chess();
  slow._quickSan = () => null;
  const read = (chess, moves) => { try { return chess.historyGeneratorArr(moves); } catch (error) { return error.message; } };
  parentPort.on('message', async pgn => {
    const result = { games: 0, moves: 0, different: 0, examples: [] };
    for await (const { moves } of gameChunks(Buffer.from(pgn).toString('utf8').split(/\n(?=\[Event )/))) {
      const a = read(quick, moves);
      const same = JSON.stringify(a) === JSON.stringify(read(slow, moves));
      result.games++;
      result.moves += a.length;
      if (!same) { result.different++; result.examples.push(moves.slice(0, 300)); }
    }
    parentPort.postMessage(result);
  });
}
