"""Checks every counted Lichess month against Lichess's own list, and adds up how many games each player has:
  python3 scripts/check-full-count.py counts.txt <folder> [players.tsv]
<folder> holds what count-copy.sh left, as <month>-part<n>-summary.json and <month>-part<n>-players.tsv.xz.
counts.txt is https://database.lichess.org/standard/counts.txt. Needs `pip install duckdb`. Fails if any month is missing or wrong."""
import json
import lzma
import pathlib
import re
import shutil
import sys
import tempfile

counts, folder, *players = sys.argv[1:]
folder = pathlib.Path(folder)
listed = {}
for line in open(counts):
    if not line.strip():
        continue
    name, games = line.split()
    listed[re.search(r'\d{4}-\d{2}', name)[0]] = int(games)

parts = {}
for file in sorted(folder.glob('*-summary.json')):
    part = json.loads(file.read_text())
    parts.setdefault(part['month'], []).append(part)

wrong = []
for month, games in sorted(listed.items()):
    found = parts.get(month, [])
    whole = found and sorted(part['part'] for part in found) == list(range(found[0]['parts']))
    read = sum(part['read'] for part in found)
    analyzed = sum(part['analyzed'] for part in found)
    if not whole or read != games or analyzed < 0.95 * read:
        wrong.append(month)
        print(f"{month}: Lichess lists {games:,}, read {read:,} and analyzed {analyzed:,} in {len(found)} of {found[0]['parts'] if found else '?'} parts")
right = [month for month in listed if month not in wrong]
print(f'{len(right)} of {len(listed)} months match Lichess, {sum(listed[month] for month in right):,} of {sum(listed.values()):,} games')
print(f"{sum(part['analyzed'] for month in right for part in parts[month]):,} of those have moves that could be counted")

if players:
    import duckdb
    with tempfile.TemporaryDirectory(dir=folder) as work:
        for file in folder.glob('*-players.tsv.xz'):
            with lzma.open(file) as packed, open(pathlib.Path(work, file.stem), 'wb') as plain:
                shutil.copyfileobj(packed, plain)
        db = duckdb.connect()
        db.execute(f"set temp_directory = '{work}'; set preserve_insertion_order = false")
        # Lichess names ignore case, and a player can change it, so one id can have several spellings.
        db.execute("""create table players as select lower(name) as id, max(name) as name, sum(games)::bigint as games
          from read_csv(?, delim = '\t', header = false, quote = '', columns = {'name': 'varchar', 'games': 'bigint'})
          group by 1""", [f'{work}/*-players.tsv'])
        total, games = db.execute('select count(*), sum(games) from players').fetchone()
        print(f'{total:,} players, {games:,} games between them (two a game)')
        db.execute(f"copy (select name, games from players order by games desc, name limit 1000) to '{players[0]}' (delimiter '\t', header false)")
sys.exit(1 if wrong else 0)
