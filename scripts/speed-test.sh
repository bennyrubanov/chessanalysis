#!/usr/bin/env bash
# Measures how fast this machine could count Lichess games. Needs Node 20 or newer, curl and zstd.
#   git clone https://github.com/bennyrubanov/chessanalysis && cd chessanalysis && npm ci --ignore-scripts && npm run build
#   bash scripts/speed-test.sh
set -u
cd "$(dirname "$0")/.."
FILE=https://database.lichess.org/standard/lichess_db_standard_rated_2026-10.pgn.zst
export WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

node -e "const os = require('os'); console.log('MACHINE', os.availableParallelism(), 'processors,', Math.round(os.totalmem() / 2 ** 30), 'GB,', os.cpus()[0]?.model, process.arch, 'node', process.version)"

# The same 123,240 games everywhere: 158 real ones, repeated.
node -e "
const text = require('fs').readFileSync('data/10.10.23_test_set', 'utf8').split(/\n(?=\[Event )/).map(game => game.trim() + '\n\n').join('');
require('fs').writeFileSync(process.env.WORK + '/games.pgn', text.repeat(780));"
start=$(node -p 'Date.now()')
node scripts/analyze-dataset.cjs --batch 5000 --out "$WORK/out.jsonl" < "$WORK/games.pgn" 2>&1 | tail -1
node -e "console.log('ENGINE', Math.round(123240 / ((Date.now() - $start) / 1000)), 'games a second')"

part() {
  curl --fail --silent --show-error --location --max-time 120 --range "$1" --output /dev/null \
    --write-out "DOWNLOAD $2 %{http_code} %{size_download} bytes at %{speed_download} a second\n" "$FILE"
}
part 0-199999999 alone
part 200000000-399999999 paired & part 400000000-599999999 paired & wait

if command -v zstd > /dev/null; then
  start=$(node -p 'Date.now()')
  curl --fail --silent --location "$FILE" 2> /dev/null | zstd -dc --long=31 2> /dev/null \
    | node scripts/analyze-dataset.cjs --games 1000000 --batch 25000 --out "$WORK/real.jsonl" 2>&1 | tail -1
  node -e "console.log('REAL 1,000,000 games in', ((Date.now() - $start) / 1000).toFixed(1), 's, download included')"
else
  echo 'REAL skipped: zstd is not installed'
fi
