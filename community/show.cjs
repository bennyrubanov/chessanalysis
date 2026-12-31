'use strict';
// Turns a card into Markdown. Titles, labels and names come from pull requests, so nothing is trusted.
const SITE = 'https://www.chessis.fun';
const plain = value => String(value).replace(/[^\p{L}\p{N} .,:;!?'"()%+/-]/gu, ' ').slice(0, 300);
const number = value => value.toLocaleString('en-US', { maximumFractionDigits: 2 });

/** What an analysis adds beyond its card: the number players are ranked by, and how often these games earned each trophy. */
function extrasMarkdown({ trophies, rank }) {
  const lines = [];
  if (rank) lines.push('', rank.value === null ? `Ranks players by ${plain(rank.label)}. These games give nothing to rank.` : `Ranks players by ${plain(rank.label)}: **${number(rank.value)}** for these games.`);
  if (trophies?.length) lines.push('', '| Trophy | How | Games that earned it |', '| --- | --- | ---: |', ...trophies.map(t => `| ${plain(t.name)} | ${plain(t.how)} | ${number(t.times)} |`));
  return lines;
}

function cardMarkdown({ title, description, author, card, record, trophies, rank }) {
  const lines = [`## ${plain(title)}`, '', `${plain(description)} By ${plain(author)}.`, ''];
  if (!card) return [...lines, '_No card: nothing to show for these games._', ...extrasMarkdown({ trophies, rank })];
  if (card.kind === 'number') lines.push(`**${number(card.value)}** ${plain(card.label)}`);
  if (card.kind === 'bars') lines.push('| | |', '| --- | ---: |', ...card.bars.map(b => `| ${plain(b.label)} | ${number(b.value)} |`));
  if (card.kind === 'board') {
    lines.push('| |a|b|c|d|e|f|g|h|', '|---|---|---|---|---|---|---|---|---|');
    for (const rank of '87654321') lines.push(`|**${rank}**|` + [...'abcdefgh'].map(f => number(card.squares[f + rank] ?? 0)).join('|') + '|');
  }
  if (record !== undefined) lines.push('', `Record: ${number(record)}`);
  return [...lines, ...extrasMarkdown({ trophies, rank })];
}

/** The card's picture, drawn by the site from the numbers in the address. */
const pictureUrl = ({ title, author, card }) =>
  `${SITE}/api/community/preview?card=${Buffer.from(JSON.stringify({ title, author, card })).toString('base64url')}`;

module.exports = { cardMarkdown, pictureUrl, plain };
