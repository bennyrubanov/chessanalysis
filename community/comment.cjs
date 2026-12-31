'use strict';
// Writes the pull request comment from a finished check. Runs from main with permission to comment, so
// the pull request supplies only cards.json, and every value in it is checked here first.
const fs = require('node:fs');
process.env.TS_NODE_COMPILER_OPTIONS = JSON.stringify({ module: 'commonjs' });
require('ts-node/register/transpile-only');
const { validateCard } = require('./kit');
const { cardMarkdown, pictureUrl, plain } = require('./show.cjs');

const MARKER = '<!-- community-card -->';
const short = (value, max) => {
  if (typeof value !== 'string' || !value || value.length > max) throw new Error('Unexpected text in cards.json');
  return value;
};
const count = value => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Error('Unexpected number in cards.json');
  return value;
};

function commentFor(json, changed) {
  const cards = JSON.parse(json);
  if (!Array.isArray(cards) || cards.length > 500) throw new Error('Unexpected cards.json');
  const lines = [MARKER, 'This is how your card looks for 158 sample games.', ''];
  let shown = 0;
  for (const entry of cards) {
    if (!changed.includes(entry?.id) || shown === 5) continue;
    const card = entry.card && validateCard(entry.card);
    const safe = { title: short(entry.title, 50), description: short(entry.description, 160), author: short(entry.author, 39), card };
    if (typeof entry.record === 'number' && Number.isFinite(entry.record)) safe.record = entry.record;
    if (entry.trophies !== undefined) {
      if (!Array.isArray(entry.trophies) || entry.trophies.length > 3) throw new Error('Unexpected trophies in cards.json');
      safe.trophies = entry.trophies.map(t => ({ name: short(t?.name, 24), how: short(t?.how, 70), times: count(t?.times) }));
    }
    if (entry.rank !== undefined) safe.rank = { label: short(entry.rank?.label, 40), value: entry.rank.value === null ? null : count(entry.rank.value) };
    if (card) lines.push(`![${plain(safe.title)}](${pictureUrl(safe)})`, '');
    lines.push('<details><summary>Numbers</summary>', '', ...cardMarkdown(safe), '', '</details>', '');
    shown++;
  }
  return shown ? lines.join('\n') : null;
}

module.exports = { commentFor, MARKER };
if (require.main === module) {
  const [cardsFile, changedFile, outFile] = process.argv.slice(2);
  const changed = fs.readFileSync(changedFile, 'utf8').split('\n')
    .map(file => /^community\/analyses\/([a-z0-9-]+)\.ts$/.exec(file)?.[1]).filter(Boolean);
  const body = commentFor(fs.readFileSync(cardsFile, 'utf8'), changed);
  if (body) fs.writeFileSync(outFile, JSON.stringify({ body }));
}
