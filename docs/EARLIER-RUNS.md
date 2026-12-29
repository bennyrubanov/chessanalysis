# The 2023 and 2024 runs, and what changed

Taken from the build notes and saved terminal output of the time. The 2026 figures are from [the full count](FULL-LICHESS.md).

## The runs

| Run | Lichess month | Games with moves in that month (2026 count) | Games in the results | Share |
| --- | --- | --- | --- | --- |
| November 28, 2023 | January 2013 | 121,332 | 121,325 | 99.99% |
| November 30, 2023 | November 2013 | 486,752 | 448,306 | 92.1% |
| January 19, 2024 | November 2013 | 486,752 | 422,636 | 86.8% |
| January 20, 2024 | November 2013 | 486,752 | 486,740 | 99.998% |
| January 21, 2024 | May 2017 | 11,658,826 | 7,068,451 | 60.6% |
| January 23, 2024 | May 2018 | 21,399,357 | 6,880,094 | 32.2% |

The last two make up the 13,948,545 games in the January 2024 slide deck. The two months hold 33,058,183 games, so about 58% never reached the results.

## What went wrong then, and in 2026

| Then | Why | In 2026 |
| --- | --- | --- |
| Results overwrote each other. The notes put it at up to half of the May 2018 run. A lock file, a write queue, callbacks and a mutex did not fix it. | Every parallel analysis read, changed and rewrote one shared `results.json`. | Did not happen. Each job writes its own file, and the files are added together afterwards. |
| `SyntaxError ... in JSON`, and the analysis exited with code 1 | One process read `results.json` while another was halfway through writing it. | Did not happen, for the same reason. |
| `Unknown line: ... game will be ignored` | The download was cut into files by size, often in the middle of a game. | Did not happen. Games are read as one stream and never cut. |
| The program crashed when it started 780 analyses at once | One analysis per file, all started together. | Did not happen. Each machine runs one worker per core. |
| Average rating came out as `NaN` | Some early games have no rating. | Those games are left out of the rating averages only. |
| "Games with no castling" and bongclouds were always 0 | Counting mistakes. | Fixed. November 2013 has 56,823 games with no castling and 2 bongclouds. |
| Average distances were wrong when runs were combined | Averages were compared run by run, without weighting them by games. | Fixed. Only totals are saved, and averages are worked out at the end. |

The real difference is that losing games is now an error. Each month's count is compared with Lichess's own, and a job fails if any game is missing.

2026 had its own problems: Hugging Face sometimes asked us to slow down, its copies of two months had wrongly numbered moves, and the first attempt at adding everything up failed. None of them lost a game in the end.

## The old numbers were right

The best 2024 run and the 2026 count cover the same month, November 2013, with different code:

| November 2013 | January 2024 | 2026 |
| --- | --- | --- |
| Games | 486,740 | 486,752 |
| Average rating | 1612.99 | 1612.99 |
| Average rating difference | 150.42 | 150.42 |
| Captures by the white queen | 662,165 | 662,185 |
| Most queens in one game | 8 | 8 |
| Longest game, in moves by either side | 325 | 325 |

Across all 32 pieces, no capture or death count differs by more than 21. The 12 missing games fit the 12 places where the file was cut.

The lost games did hide one record: a [10-queen game](https://lichess.org/AnY0xZyi) from May 2017, when the deck said 9 was the most.
