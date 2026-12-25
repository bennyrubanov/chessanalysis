"""Prints Lichess games as PGN from a file of the Hugging Face copy, for analyze-dataset.cjs:
  python3 scripts/huggingface-to-pgn.py train-00000-of-00072.parquet | node scripts/analyze-dataset.cjs
The copy downloads over 100 times faster than database.lichess.org: https://huggingface.co/datasets/Lichess/standard-chess-games
Needs `pip install duckdb`."""
import sys

import duckdb

TAGS = {
    'Event': 'Event',
    'Site': "case when Site like 'http%' then Site else 'https://lichess.org/' || Site end",
    'White': 'White',
    'Black': 'Black',
    'Result': 'Result',
    'UTCDate': "replace(UTCDate::varchar, '-', '.')",
    'UTCTime': 'left(UTCTime::varchar, 8)',
    'WhiteElo': "coalesce(WhiteElo::varchar, '?')",
    'BlackElo': "coalesce(BlackElo::varchar, '?')",
    'WhiteRatingDiff': "printf('%+d', WhiteRatingDiff::bigint)",
    'BlackRatingDiff': "printf('%+d', BlackRatingDiff::bigint)",
    'WhiteTitle': 'WhiteTitle',
    'BlackTitle': 'BlackTitle',
    'ECO': 'ECO',
    'Opening': 'Opening',
    'TimeControl': 'TimeControl',
    'Termination': 'Termination',
}

lines = ', '.join(f"""'[{tag} "' || ({value}) || '"]\n'""" for tag, value in TAGS.items())
# concat() leaves out a tag whose value is missing.
games = duckdb.connect().execute(
    f"select concat({lines}, '\n', movetext, '\n\n') from read_parquet(?)", [sys.argv[1:]])
while rows := games.fetchmany(20000):
    sys.stdout.write(''.join(row[0] for row in rows))
