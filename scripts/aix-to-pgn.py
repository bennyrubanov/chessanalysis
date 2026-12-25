"""Prints Lichess games as PGN from the Aix copy, which has newer months than Lichess's own Hugging Face copy:
  python3 scripts/aix-to-pgn.py 2025-10 [games] | node scripts/analyze-dataset.cjs
https://huggingface.co/datasets/thomasd1/aix-lichess-database. Needs `pip install duckdb==1.5.4`, the version its extension supports.
It has no Event line, so the speed is worked out from the clock as Lichess does now. Don't use it for old months."""
import sys

import duckdb

FILES = 'https://huggingface.co/datasets/thomasd1/aix-lichess-database/resolve/main/low_compression/aix_lichess_%s_low.parquet'

# Lichess names a game's speed by its expected length: the clock plus 40 increments.
SPEED = """case when time_initial is null then 'Correspondence'
  when time_initial::int + 40 * time_increment::int < 30 then 'UltraBullet'
  when time_initial::int + 40 * time_increment::int < 180 then 'Bullet'
  when time_initial::int + 40 * time_increment::int < 480 then 'Blitz'
  when time_initial::int + 40 * time_increment::int < 1500 then 'Rapid'
  else 'Classical' end"""
TAGS = {
    'Event': f"'Rated ' || {SPEED} || coalesce(' tournament https://lichess.org/tournament/' || tournament, ' game')",
    'Site': "'https://lichess.org/' || lichess_id",
    'White': 'white',
    'Black': 'black',
    'Result': 'result',
    'UTCDate': "strftime(utc_timestamp, '%Y.%m.%d')",
    'UTCTime': "strftime(utc_timestamp, '%H:%M:%S')",
    'WhiteElo': "coalesce(white_rating::varchar, '?')",
    'BlackElo': "coalesce(black_rating::varchar, '?')",
    'WhiteRatingDiff': "printf('%+d', white_rating_diff::bigint)",
    'BlackRatingDiff': "printf('%+d', black_rating_diff::bigint)",
    'WhiteTitle': 'white_title',
    'BlackTitle': 'black_title',
    'ECO': 'eco',
    'Opening': 'opening',
    'TimeControl': "coalesce(time_initial || '+' || time_increment, '-')",
    'Termination': 'termination',
}

month, *limit = sys.argv[1:]
source = month if month.endswith('.parquet') else FILES % month
db = duckdb.connect()
db.execute('install aixchess from community; load aixchess')
lines = ', '.join(f"""'[{tag} "' || ({value}) || '"]\n'""" for tag, value in TAGS.items())
games = db.execute(
    f"select concat({lines}, '\n', to_pgn(movedata), ' ', result, '\n\n') from read_parquet(?)"
    + (f' limit {int(limit[0])}' if limit else ''), [source])
while rows := games.fetchmany(20000):
    sys.stdout.write(''.join(row[0] for row in rows))
