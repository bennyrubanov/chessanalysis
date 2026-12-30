'use strict';
// Runs the shared engine over a Lichess database file read from standard input:
//   curl -s <file>.pgn.zst | zstd -dc | node scripts/analyze-dataset.cjs --games 14000000 --out batches.jsonl
// Each output line is one batch's results from engine/analyze.ts. chessis.fun adds batches together.
// Player names are most of a batch, so they are counted here. The last line lists the most active ones instead.
// Run `npm run build` first.
const { createWriteStream, writeFileSync } = require('node:fs');
const { availableParallelism } = require('node:os');
const { once } = require('node:events');
const { Worker, isMainThread, parentPort } = require('node:worker_threads');

const START = Buffer.from('[Event ');

/** Yields buffers of `size` whole games, `limit` games in all. */
async function* batches(input, size, limit) {
  let rest = Buffer.alloc(0);
  let left = limit;
  let chunks = [];
  let pending = 0;
  for await (const chunk of input) {
    chunks.push(chunk);
    pending += chunk.length;
    if (pending < 16 * 1024 * 1024) continue;
    rest = Buffer.concat([rest, ...chunks]);
    chunks = [];
    pending = 0;
    // A game counts as whole once the next one has started.
    for (;;) {
      const want = Math.min(size, left);
      const end = startOf(rest, want);
      if (end === -1) break;
      yield { games: want, pgn: Uint8Array.from(rest.subarray(0, end)) };
      rest = rest.subarray(end);
      left -= want;
      if (left === 0) return;
    }
  }
  rest = Buffer.concat([rest, ...chunks]);
  while (rest.length && left > 0) {
    const want = Math.min(size, left);
    const end = startOf(rest, want);
    const pgn = end === -1 ? rest : rest.subarray(0, end);
    const games = end === -1 ? count(pgn) : want;
    if (games) yield { games, pgn: Uint8Array.from(pgn) };
    if (end === -1) return;
    rest = rest.subarray(end);
    left -= games;
  }
}

/** Where game number `n` (counted from 0) starts, or -1. Only a tag at the start of a line counts. */
function startOf(buffer, n) {
  for (let at = buffer.indexOf(START); at !== -1; at = buffer.indexOf(START, at + 1)) {
    if (at > 0 && buffer[at - 1] !== 10) continue;
    if (n-- === 0) return at;
  }
  return -1;
}

function count(buffer) {
  let n = 0;
  for (let at = buffer.indexOf(START); at !== -1; at = buffer.indexOf(START, at + 1)) if (at === 0 || buffer[at - 1] === 10) n++;
  return n;
}

async function main() {
  const option = (name, fallback) => {
    const i = process.argv.indexOf(`--${name}`);
    return i === -1 ? fallback : process.argv[i + 1];
  };
  const limit = Number(option('games', Infinity));
  const size = Number(option('batch', 50000));
  const out = createWriteStream(option('out', 'batches.jsonl'));
  const workers = Array.from({ length: Number(option('workers', availableParallelism())) }, () => new Worker(__filename));
  const free = [...workers];
  const running = new Set();
  let read = 0;
  let analyzed = 0;
  const players = new Map();

  for await (const { games, pgn } of batches(process.stdin, size, limit)) {
    while (!free.length) await Promise.race(running);
    const worker = free.pop();
    const job = once(worker, 'message').then(async ([{ result, error }]) => {
      if (error) throw new Error(error);
      free.push(worker);
      running.delete(job);
      analyzed += result?.['Number of games analyzed'] ?? 0;
      for (const [name, games] of result?.playerCounts ?? []) players.set(name, (players.get(name) ?? 0) + games);
      if (result) delete result.playerCounts;
      if (result && !out.write(JSON.stringify(result) + '\n')) await once(out, 'drain');
      console.error(`${analyzed} games analyzed`);
    });
    running.add(job);
    read += games;
    worker.postMessage(pgn, [pgn.buffer]);
  }
  await Promise.all(running);
  await Promise.all(workers.map(worker => worker.terminate()));
  // Ties go by name, because batches can finish in any order.
  const most = [...players].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 20);
  out.end(JSON.stringify({ players: players.size, most }) + '\n');
  // Every name, so that months counted on different machines can still be added together.
  if (option('players')) writeFileSync(option('players'), [...players].map(([name, games]) => `${name}\t${games}\n`).join(''));
  await once(out, 'finish');
  console.error(`Done: ${read} games read, ${analyzed} analyzed, ${read - analyzed} left out`);
  const short = Number.isFinite(limit) && read < limit;
  if (short) console.error(`The file ended before ${limit} games`);
  // The download is still open when --games stops early.
  process.exit(short ? 1 : 0);
}

if (isMainThread) {
  if (require.main === module) main().catch(error => { console.error(error); process.exit(1); });
} else {
  const analyze = require('../dist/engine/analyze').default;
  console.log = () => {};
  parentPort.on('message', async pgn => {
    try {
      const games = Buffer.from(pgn).toString('utf8').split(/\n(?=\[Event )/);
      parentPort.postMessage({ result: await analyze(games, {}, undefined, true) });
    } catch (error) {
      parentPort.postMessage({ error: error.stack });
    }
  });
}

module.exports = { batches, count };
