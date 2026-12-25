#!/usr/bin/env bash
# Counts one job's games from Hugging Face: count-copy.sh 2024-01 <part> <parts> [files]
# Months after September 2025 come from the Aix copy, one whole file: count-copy.sh 2025-10 0 1
# Leaves batches.jsonl, players.tsv and summary.json in the current folder. Fails if any game went missing.
set -euo pipefail
month=$1 part=$2 parts=$3 limit=${4:-100000}
here=$(cd "$(dirname "$0")" && pwd)
echo 0 > expected
if [[ $month > 2025-09 ]]; then
  [ "$part/$parts" = 0/1 ]
else
  node "$here/full-lichess-plan.cjs" "$month" "$part" "$parts" > all.txt
  head -n "$limit" all.txt > files.txt
  [ -s files.txt ]
fi

count_rows() {
  python3 -c "
import duckdb, sys
rows = duckdb.execute('select sum(num_rows) from parquet_file_metadata(?)', [sys.argv[1:]]).fetchall()[0][0]
total = int(open('expected').read()) + int(rows)
open('expected', 'w').write(str(total))" "$@"
}

produce() {
  if [[ $month > 2025-09 ]]; then
    curl -fsSL --retry 8 --retry-all-errors -o month.parquet "https://huggingface.co/datasets/thomasd1/aix-lichess-database/resolve/main/low_compression/aix_lichess_${month}_low.parquet"
    count_rows month.parquet
    python3 "$here/aix-to-pgn.py" month.parquet
    rm -f month.parquet
    return
  fi
  # A few files at a time, so the disk never holds a whole month.
  split -l 5 files.txt group.
  for group in group.*; do
    names=()
    while read -r path; do
      curl -fsSL --retry 8 --retry-all-errors -o "${path##*/}" "https://huggingface.co/datasets/Lichess/standard-chess-games/resolve/main/$path"
      names+=("${path##*/}")
    done < "$group"
    count_rows "${names[@]}"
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
