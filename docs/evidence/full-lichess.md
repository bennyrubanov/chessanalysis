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

## full-lichess/7: The first 200,000 games of January 2024 give the same totals from Hugging Face and from Lichess

Fresh for: always

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-25 01:59 | proven | Actions run 51703479936 | Identical checksums | https://github.com/bennyrubanov/chessanalysis/actions/runs/51703479936 |  |

## full-lichess/8: The Aix copy gives the same totals as the Hugging Face copy for the first 200,000 games of August 2025

Fresh for: always
Not shown: Other months, or months before Lichess's current speed names

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-25 01:59 | proven | Actions run 51705505979 | Identical totals; October 2025 and August 2026 hold exactly Lichess's game counts | https://github.com/bennyrubanov/chessanalysis/actions/runs/51705505979 |  |

## full-lichess/9: GitHub runners range from about 7,000 to 12,700 games a second

Fresh for: 30 days
Not shown: The slowest machine GitHub may give
Settled by: More runs

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-25 01:59 | likely | Actions runs 51702217654 and 51703479936 | 1,394,617 games in 110 s and 1,410,852 in 201 s | https://github.com/bennyrubanov/chessanalysis/actions/runs/51703479936 |  |

## full-lichess/10: The games left out of the statistics have no moves, apart from rare illegal ones

Fresh for: always
Not shown: Every month; three were checked

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-25 20:16 | proven | Actions runs 51837638770, 51839742999 and 51841147679 | Games without a move equal the games left out in January 2015 (13,720) and April 2026 (378,487). May 2015 has 19,639, plus one game that castles after its rook moved, which python-chess also rejects | https://github.com/bennyrubanov/chessanalysis/actions/runs/51841147679 |  |

## full-lichess/11: Claude cloud counted two full months that match Lichess's counts exactly

Fresh for: always
Not shown: How much of the Claude plan it used

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-25 19:35 | proven | The cloud thread's summary files | August 2025: 92,695,519 games. April 2026: 89,962,564 games in 6,519 s | summary.json from scripts/count-copy.sh for each month |  |

## full-lichess/12: Six finished months barely move the site's averages

Fresh for: always
Not shown: Months before August 2025, which may differ more

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-26 06:20 | proven | chessis.fun scripts/global-averages.cjs over August 2025 and April to August 2026 | 539,676,543 games: average rating 1,647.52 against 1,651.80 on the site, no castling 9.55% against 9.35%, checkmates 24.7% against 25.4% | The seven batches files from scripts/count-copy.sh, and lib/globalAverages.json (13,975,236 games) |  |

## full-lichess/13: Reading Lichess's own site in ordered pieces gives the same totals as the copy

Fresh for: always
Not shown: A whole recent month

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-26 06:25 | proven | Actions run 51908201513 | January 2013, 121,332 games: identical batches and player counts, and the file's published checksum matched | https://github.com/bennyrubanov/chessanalysis/actions/runs/51908201513 |  |

## full-lichess/14: 162 of 167 months match Lichess's own counts exactly

Fresh for: always

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-28 04:10 | proven | scripts/check-full-count.py over Actions run 52220544156 and the six cloud months | 8,016,382,351 of 8,410,854,903 games read, 7,995,214,094 of them with moves. Left: September to November 2026, and the two months below | https://github.com/bennyrubanov/chessanalysis/actions/runs/52220544156 |  |

## full-lichess/15: The Hugging Face copies of March 2018 and October 2024 number their moves wrongly

Fresh for: 30 days
Not shown: Why October 2024 also has 164,340 more games than Lichess lists

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-28 04:12 | proven | Actions run 52221969395 | Games start "0... e4 1. e6", so the engine found no first move and left every game out. September 2024 is normal. Both months are counted again from Lichess's own site | https://github.com/bennyrubanov/chessanalysis/actions/runs/52221969395 |  |

## full-lichess/16: All 8,410,854,903 games are counted, and all 167 months match Lichess's own counts

Fresh for: always

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-28 20:56 | proven | scripts/check-full-count.py over Actions runs 51824024976, 52217409439 and 52312329432 and the six cloud months | 167 of 167 months match; 8,388,460,622 games have moves | https://github.com/bennyrubanov/chessanalysis/actions/runs/52312329432 |  |

## full-lichess/17: Over all of Lichess the average rating is 1,641.36 and 10.13% of games have no castling

Fresh for: always
Not shown: How the averages changed from year to year

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-28 20:56 | proven | chessis.fun scripts/global-averages.cjs over the 167 monthly files | On the site before: 1,651.80 and 9.35%, from 13,975,236 January 2024 games. 15,638 games end in mate but carry another termination tag, so checkmates and mated kings differ by that many | One file a month, added with scripts/merge-batches.cjs |  |

## full-lichess/18: What the whole count shows about pieces, openings, endings and years

Fresh for: always
Not shown: Why any of the changes over time happened

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-29 22:30 | proven | Sums by script over the 167 monthly files | The figures in FINDINGS.md. A draw adds a half to each side's wins in `openings`, so win rates subtract it | docs/FINDINGS.md |  |

## full-lichess/19: The engine is roughly 90 times faster than the 2024 run on the same kind of laptop

Fresh for: always
Settled by: Running the January 2024 code and the current engine on the same games on one machine
Not shown: A full run of the old code on the same games today. The 2024 figure covers a whole run, the 2026 one a short counting test

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-29 22:37 | likely | The January 2024 slide deck and the M2 Max test | About 280 games a second (13.9 million in 14 hours) against 25,400 | https://github.com/bennyrubanov/chessanalysis/pull/69 |  |

## full-lichess/20: The January 2024 runs lost about 58% of their games

Fresh for: always
Not shown: How much was overwritten and how much failed for other reasons

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-29 22:50 | proven | Saved 2024 output against the 2026 monthly files | 7,068,451 of 11,658,826 games from May 2017 and 6,880,094 of 21,399,357 from May 2018 | docs/EARLIER-RUNS.md |  |

## full-lichess/21: The 2024 and 2026 counts agree on November 2013

Fresh for: always
Not shown: That a mistake shared by both versions of the code is absent

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-29 22:50 | proven | Saved January 20, 2024 output against 2013-11 in the 2026 count | 486,740 and 486,752 games, the same average rating (1612.99) and gap (150.42), and no piece's captures or deaths differ by more than 21 | docs/EARLIER-RUNS.md |  |

## full-lichess/22: The tidied engine is about 1.7 times faster and gives the same totals

Fresh for: always
Not shown: How long a full count takes with it

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-29 23:12 | proven | Old and new engine on one Hugging Face file each from June 2014, May 2019 and June 2025, on the same GitHub machine | 54.7, 32.5 and 171.1 seconds before, 31.5, 18.7 and 102.9 after. Every batch and every player's game count is identical. In June 2025 only the order of the top-20 player list differed, which depended on which batch finished first and now breaks ties by name | https://github.com/bennyrubanov/chessanalysis/actions/runs/52632659430 |  |

## full-lichess/23: The quick way of reading moves agrees with the full list of legal moves

Fresh for: always
Not shown: All 8.4 billion games read both ways

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-29 23:12 | proven | `scripts/check-move-reading.cjs` on real games from June 2014, May 2019 and June 2025 | 861,962 games and 57,453,755 moves, none read differently | https://github.com/bennyrubanov/chessanalysis/actions/runs/52632659430 |  |

## full-lichess/24: The biggest rating gap, 3,390, is what Lichess itself records

Fresh for: always
Not shown: How the higher player came to have that rating

| Read (UTC) | Status | Source | What it showed | Evidence | Why the status changed |
| --- | --- | --- | --- | --- | --- |
| 2026-12-29 23:50 | proven | Lichess's public game export, read in another session and passed on | Both games are rated 1-minute games from December 24, 2025, 570 against 3960, with the 3960 marked provisional | https://lichess.org/EqVjHIdJ https://lichess.org/xflCRMAV |  |
