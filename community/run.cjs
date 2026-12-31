'use strict';
// npm run community                              checks every analysis, then shows its card for sample games
// npm run community -- --lichess yourname        the same, for your own latest games
// npm run community -- --chesscom yourname
// npm run community -- games.pgn [yourname]      the same, for a file
const fs = require('node:fs');
const path = require('node:path');
process.env.TS_NODE_COMPILER_OPTIONS = JSON.stringify({ module: 'commonjs' });
require('ts-node/register/transpile-only');
const { Chess } = require('../engine/chess');
const kit = require('./kit');
const { checkAll } = require('../engine/community/check.cjs');
const { sampleGames, splitGames, chesscomGames, lichessGames } = require('../engine/community/games.cjs');
const { cardMarkdown, plain } = require('./show.cjs');

async function games(args) {
  const [first, second] = args;
  if (first === '--lichess' || first === '--chesscom') {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(second ?? '')) throw new Error(`Add your username, such as: npm run community -- ${first} yourname`);
    const list = await (first === '--lichess' ? lichessGames : chesscomGames)(second);
    return { list: list.map(pgn => kit.markPlayer(pgn, second)), from: `${second}'s latest ${list.length} games` };
  }
  if (first) {
    const list = splitGames(fs.readFileSync(first, 'utf8'));
    return { list: second ? list.map(pgn => kit.markPlayer(pgn, second)) : list, from: `${list.length} games in ${path.basename(first)}` };
  }
  const list = sampleGames(fs.readFileSync(path.join(__dirname, '..', 'data', '10.10.23_test_set'), 'utf8'));
  return { list, from: `${list.length} sample games, with the player on White in every other game` };
}

async function main() {
  const chess = new Chess();
  const { analyses, failures } = checkAll({
    dir: path.join(__dirname, 'analyses'), load: require, kit, replay: moves => chess.historyGeneratorArr(moves),
  });
  const out = ['# Community analyses', ''];
  const cards = [];
  if (!failures.length) {
    const { list, from } = await games(process.argv.slice(2));
    const run = kit.startRun(analyses, (id, error) => failures.push(`${id}: stopped on a real game: ${error.message}`));
    let spent = 0;
    for (const pgn of list) {
      const metadata = pgn.split(/\r?\n/).filter(line => line.startsWith('['));
      const moves = pgn.slice(pgn.search(/^1\./m)).replace(/\s+/g, ' ');
      const game = kit.toGame(chess.historyGeneratorArr(moves), metadata);
      const start = process.hrtime.bigint();
      run.add(game);
      spent += Number(process.hrtime.bigint() - start) / 1e6;
    }
    if (!list.length) failures.push('No games found');
    const each = spent / Math.max(1, list.length * analyses.length);
    if (each > 1) failures.push(`Too slow: ${each.toFixed(2)} ms per game per analysis, the limit is 1 ms`);
    const saved = run.results();
    out.push(`All examples pass. These cards are for ${from}.`, '');
    for (const { id, title, description, author, ...analysis } of analyses) {
      if (!saved[id]) continue;
      try {
        const card = kit.cardFor({ id, ...analysis }, saved[id], list.length);
        const entry = { id, title, description, author, card };
        if (saved[id].record) entry.record = saved[id].record.value;
        const trophies = kit.trophiesFor({ id, ...analysis }, saved[id]);
        if (trophies) entry.trophies = trophies.map(({ name, how, times }) => ({ name, how, times }));
        const rank = kit.rankFor({ id, ...analysis }, saved[id], list.length);
        if (rank) entry.rank = rank;
        else if (analysis.rank) entry.rank = { label: analysis.rank.label, value: null };
        cards.push(entry);
        out.push(...cardMarkdown(entry), '');
      } catch (error) { failures.push(`${id}: ${error.message}`); }
    }
  }
  if (failures.length) out.push('**These need fixing:**', '', ...failures.map(f => '- ' + plain(f)));
  console.log(out.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, out.join('\n') + '\n');
  if (process.env.CARDS_FILE && !failures.length) fs.writeFileSync(process.env.CARDS_FILE, JSON.stringify(cards));
  if (failures.length) process.exitCode = 1;
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
