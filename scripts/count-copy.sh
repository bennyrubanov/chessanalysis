#!/usr/bin/env bash
# Counts one job's games from the Hugging Face copy: count-copy.sh 2024-01 <part> <parts> [files]
# Leaves batches.jsonl, players.tsv and summary.json in the current folder. Fails if any game went missing.
set -euo pipefail
month=$1 part=$2 parts=$3 limit=${4:-100000}
here=$(cd "$(dirname "$0")" && pwd)
node "$here/full-lichess-plan.cjs" "$month" "$part" "$parts" > all.txt
head -n "$limit" all.txt > files.txt
[ -s files.txt ]
echo 0 > expected

produce() {
  # A few files at a time, so the disk never holds a whole month.
  split -l 5 files.txt group.
  for group in group.*; do
    names=()
    while read -r path; do
      curl -fsSL --retry 8 --retry-all-errors -o "${path##*/}" "https://huggingface.co/datasets/Lichess/standard-chess-games/resolve/main/$path"
      names+=("${path##*/}")
    done < "$group"
    python3 -c "
import duckdb, sys
rows = duckdb.execute('select sum(num_rows) from parquet_file_metadata(?)', [sys.argv[1:]]).fetchall()[0][0]
total = int(open('expected').read()) + int(rows)
open('expected', 'w').write(str(total))" "${names[@]}"
    python3 "$here/huggingface-to-pgn.py" "${names[@]}"
    rm -f "${names[@]}" "$group"
  done
}

start=$(date +%s)
( while sleep 300; do echo "PROGRESS $(( $(date +%s) - start )) s, $(tail -1 progress.txt)"; done ) &
ticker=$!
trap 'kill $ticker 2> /dev/null || true' EXIT
produce | node "$here/analyze-dataset.cjs" --out batches.jsonl --players players.tsv 2> progress.txt || { tail -20 progress.txt; exit 1; }
read -r _ read_games _ _ analyzed _ <<< "$(tail -1 progress.txt)"
echo "SUMMARY $month part $part of $parts: $read_games games read, $analyzed analyzed, $(cat expected) expected, $(( $(date +%s) - start )) s"
[ "$read_games" = "$(cat expected)" ]
printf '{"month":"%s","part":%s,"parts":%s,"read":%s,"analyzed":%s}\n' "$month" "$part" "$parts" "$read_games" "$analyzed" > summary.json
