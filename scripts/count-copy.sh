#!/usr/bin/env bash
# Counts one job's games from Hugging Face: count-copy.sh 2024-01 <part> <parts> [files]
# Months after September 2025 come from the Aix copy, one whole file: count-copy.sh 2025-10 0 1
# Months after August 2026 come from Lichess's own site, which is far slower: count-copy.sh 2026-09 0 1
# SOURCE=lichess, aix or official picks the source instead.
# Leaves batches.jsonl, players.tsv and summary.json in the current folder. Fails if any game went missing.
set -euo pipefail
month=$1 part=$2 parts=$3 limit=${4:-100000}
here=$(cd "$(dirname "$0")" && pwd)
source=${SOURCE:-official}
if [ -z "${SOURCE:-}" ]; then
  [[ $month > 2025-09 ]] && source=aix
  [[ $month > 2026-08 ]] && source=lichess
fi
echo 0 > expected
if [ "$source" != official ]; then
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

# Four pieces at a time, in order, so the disk never holds a whole month. The checksum covers all of them.
from_lichess() {
  local site=https://database.lichess.org/standard name=lichess_db_standard_rated_$month.pgn.zst
  local size piece=$((${PIECE_MB:-128} * 1024 * 1024)) i ahead hash
  local -a pids
  # Files are read first, because grep would close the download early.
  curl -fsS --retry 8 --retry-all-errors -o counts.txt "$site/counts.txt"
  curl -fsS --retry 8 --retry-all-errors -o sums.txt "$site/sha256sums.txt"
  awk -v name="$name" '$1 == name { print $2 }' counts.txt > expected
  [ -s expected ]
  size=$(curl -fsSI --retry 8 --retry-all-errors "$site/$name" | tr -d '\r' | awk 'tolower($1) == "content-length:" { print $2 }')
  fetch() {
    [ $(($1 * piece)) -lt "$size" ] || return 0
    curl -fsS --retry 20 --retry-all-errors --speed-limit 20000 --speed-time 60 \
      -r "$(($1 * piece))-$((($1 + 1) * piece - 1))" -o "piece.$1" "$site/$name"
  }
  mkfifo hash.pipe
  sha256sum < hash.pipe > sum.txt &
  hash=$!
  {
    for ahead in 0 1 2 3; do fetch $ahead & pids[ahead]=$!; done
    for ((i = 0; i * piece < size; i++)); do
      wait "${pids[i]}"
      cat "piece.$i"
      rm -f "piece.$i"
      ahead=$((i + 4))
      fetch $ahead & pids[ahead]=$!
    done
  } | tee hash.pipe | zstd -dc
  wait "$hash"
  grep -q "^$(cut -d' ' -f1 sum.txt) .*$name" sums.txt
}

produce() {
  if [ "$source" = lichess ]; then
    from_lichess
    return
  fi
  if [ "$source" = aix ]; then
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
[ "$read_games" -gt 0 ]
[ "$read_games" = "$(cat expected)" ]
# About 1% of games have no moves. The Hugging Face copies of March 2018 and October 2024 gave none with moves at all.
[ $((analyzed * 100)) -ge $((read_games * 95)) ]
printf '{"month":"%s","part":%s,"parts":%s,"read":%s,"analyzed":%s}\n' "$month" "$part" "$parts" "$read_games" "$analyzed" > summary.json
