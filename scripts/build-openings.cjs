'use strict';
// Rebuilds engine/openings/openings.json from the Lichess lists beside it (a.tsv to e.tsv).
// Run after updating a list: node scripts/build-openings.cjs
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

function build({ Chess, positionKey }) {
  const chess = new Chess();
  const names = {};
  let longest = 0;
  let lines = 0;
  for (const file of 'abcde') {
    const rows = fs.readFileSync(path.join(root, 'engine/openings', file + '.tsv'), 'utf8').trim().split(/\r?\n/);
    for (const row of rows.slice(1)) {
      const [, name, pgn] = row.split('\t');
      const history = chess.historyGeneratorArr(pgn, { trackRepetition: false });
      const key = positionKey(history.at(-1).board, history.length);
      // One position has two names. Its usual move order (1. e4 e5 2. f4) comes later in the lists, so it wins.
      if (names[key] && names[key] !== name && name !== "King's Gambit Accepted: Mason-Keres Gambit") {
        throw new Error(`Two names for one position: ${names[key]} and ${name}`);
      }
      names[key] = name;
      longest = Math.max(longest, history.length);
      lines++;
    }
  }
  return { names, longest, lines };
}

module.exports = { build };

if (require.main === module) {
  require('ts-node/register/transpile-only');
  const { names, longest, lines } = build({ ...require('../engine/chess'), ...require('../engine/findOpening') });
  fs.writeFileSync(path.join(root, 'engine/openings/openings.json'), JSON.stringify(names, null, 0).replaceAll('","', '",\n"') + '\n');
  console.log(`${lines} lines, ${Object.keys(names).length} positions, longest ${longest} half-moves`);
}
