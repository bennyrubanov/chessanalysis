# Counting every Lichess game

Problem: [FULL-LICHESS](../FULL-LICHESS.md)
Names: all of Lichess, full Lichess, engine speed

## full-lichess/1: The faster engine returns the same totals as the old one at about 2.8 times the speed

Fresh for: always
Not shown: The speed on a GitHub runner or on a full month

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-25 01:17 | proven | Both engines on the same 4-core container | 123,240 games: 22.3 s and 8.0 s, identical output | scripts/analyze-dataset.cjs, 158 real games repeated; 1,500 random games also gave identical moves and totals |  |

## full-lichess/2: Lichess lists 8,410,854,903 standard rated games through November 2026

Fresh for: 30 days

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-25 01:17 | proven | database.lichess.org/standard/counts.txt | 167 monthly counts, added by script | https://database.lichess.org/standard/counts.txt |  |

## full-lichess/3: The first GitHub trial did about 2,080 games a second with the old engine

Fresh for: always
Not shown: Whether the download or the engine was the limit

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-25 01:17 | proven | GitHub Actions run 51699522808 | 200,000 games in the 97 s counting step, download included | https://github.com/bennyrubanov/chessanalysis/actions/runs/51699522808 |  |
| 2026-12-25 01:19 | proven | The dataset thread's second trial, run 51700014671 | 200,000 games in about 152 s, against 97 s in the first trial, so machines vary | https://github.com/bennyrubanov/chessanalysis/actions/runs/51700014671 |  |

## full-lichess/4: How fast Lichess serves parallel downloads

Fresh for: 1 day
Settled by: One full month on GitHub, then two at once

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-25 01:17 | unknown | database.lichess.org and a web search | No stated limit found | https://database.lichess.org/ |  |
| 2026-12-25 01:34 | proven | Actions run 51701775881 | One download 1.25 MB/s; four at once 0.80 to 1.50 MB/s each | https://github.com/bennyrubanov/chessanalysis/actions/runs/51701775881 | Measured on a GitHub runner |

## full-lichess/5: The Hugging Face copy gives the same totals as Lichess's own file for January 2013

Fresh for: always
Not shown: The same for later months

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-25 01:34 | proven | Actions run 51702217654 | 121,332 games from each, identical checksum of the sorted batches | https://github.com/bennyrubanov/chessanalysis/actions/runs/51702217654 |  |

## full-lichess/6: A GitHub runner counted 1,394,617 games from January 2025 in 110 seconds, download included

Fresh for: always
Not shown: Slower runner models

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-25 01:34 | proven | Actions run 51702217654 | 4 s download, 106 s to convert and count, on an AMD EPYC 9V45 | https://github.com/bennyrubanov/chessanalysis/actions/runs/51702217654 |  |
