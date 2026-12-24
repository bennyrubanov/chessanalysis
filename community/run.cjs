'use strict';
// npm run community [games.pgn]
// Checks every analysis, then shows each card's numbers over a real set of games.
const fs = require('node:fs');
const path = require('node:path');
process.env.TS_NODE_COMPILER_OPTIONS = JSON.stringify({ module: 'commonjs' });
require('ts-node/register/transpile-only');
const { Chess } = require('../src/cjsmin/chess');
const { gameChunks } = require('../src/fileReader');
const kit = require('./kit');
const { checkAll } = require('./check.cjs');

const text = value => String(value).replace(/[|<>`[\]\\]/g, ' '); // Titles come from pull requests.

function draw(card, record) {
  const lines = [];
  if (!card) return ['_No card: nothing to show for these games._'];
  if (card.kind === 'number') lines.push(`**${card.value.toLocaleString('en-US')}** ${text(card.label)}`);
  if (card.kind === 'bars') lines.push('| | |', '| --- | ---: |',
    ...card.bars.map(b => `| ${text(b.label)} | ${b.value.toLocaleString('en-US')} |`));
  if (card.kind === 'board') {
    lines.push(`Each square's number of ${text(card.unit)}s:`, '', '| |a|b|c|d|e|f|g|h|', '|---|---|---|---|---|---|---|---|---|');
    for (const rank of '87654321') lines.push(`|**${rank}**|` + [...'abcdefgh'].map(f => card.squares[f + rank] ?? 0).join('|') + '|');
  }
  if (record) lines.push('', `Record: ${record.value} (${text(record.link)})`);
  return lines;
}

async function main() {
  const chess = new Chess();
  const { analyses, failures } = checkAll({
    dir: path.join(__dirname, 'analyses'), load: require, kit, replay: moves => chess.historyGeneratorArr(moves),
  });
  const out = ['# Community analyses', ''];
  if (failures.length) out.push('**These need fixing:**', '', ...failures.map(f => '- ' + text(f)));
  else {
    const sample = process.argv[2] ?? path.join(__dirname, '..', 'data', '10.10.23_test_set');
    const run = kit.startRun(analyses, (id, error) => failures.push(`${id}: stopped on a real game: ${error.message}`));
    let games = 0, spent = 0;
    for await (const { moves, metadata } of gameChunks(sample)) {
      const game = kit.toGame(chess.historyGeneratorArr(moves), metadata);
      const start = process.hrtime.bigint();
      run.add(game);
      spent += Number(process.hrtime.bigint() - start) / 1e6;
      games++;
    }
    if (!games) failures.push('The sample file has no games');
    const each = spent / Math.max(1, games * analyses.length);
    if (each > 1) failures.push(`Too slow: ${each.toFixed(2)} ms per game per analysis, the limit is 1 ms`);
    const saved = run.results();
    out.push(`All examples pass. These are the cards for ${games} sample games.`, '');
    for (const analysis of analyses) {
      if (!saved[analysis.id]) continue;
      out.push(`## ${text(analysis.title)}`, '', `${text(analysis.description)} By ${analysis.author}.`, '');
      try { out.push(...draw(kit.cardFor(analysis, saved[analysis.id], games), saved[analysis.id].record), ''); }
      catch (error) { failures.push(`${analysis.id}: ${error.message}`); }
    }
    if (failures.length) out.push('**These need fixing:**', '', ...failures.map(f => '- ' + text(f)));
  }
  console.log(out.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, out.join('\n') + '\n');
  if (failures.length) process.exitCode = 1;
}
main();
