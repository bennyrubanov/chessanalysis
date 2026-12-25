# Counting every Lichess game

Measured on December 25, 2026. The full run has not started. Reads are in [the evidence tracker](evidence/full-lichess.md).

- **Size:** 8,410,854,903 standard rated games through November 2026 ([Lichess's counts](https://database.lichess.org/standard/counts.txt)). About 95 million more arrive each month.
- **The limit was the download.** database.lichess.org gave a GitHub runner about 1.2 MB a second, and about 1 MB a second each to four downloads at once. One month is about 31 GB, so about 7 hours on one download.
- **The way round it:** Lichess's [copy on Hugging Face](https://huggingface.co/datasets/Lichess/standard-chess-games) gave the same kind of runner 183 MB a second. It covers January 2013 through September 2025, about 7.1 billion games, in files of up to about 1.4 million games. For January 2013 it gave the same totals as Lichess's own file.
- **Real speed:** one 4-vCPU GitHub runner downloaded, converted and counted 1,394,617 games from January 2025 in 110 seconds, about 12,700 a second.

| Where | Time for the Hugging Face part | Cost | Notes |
| --- | --- | --- | --- |
| GitHub, 5 runners | about 31 hours | $0 | [Terms](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features) bar disproportionate load. About 160 runner-hours in all |
| GitHub, 20 runners | about 8 hours | $0 | The most a free account can run at once |
| [Railway](https://railway.com/pricing) Hobby | a few hours | about $25 | If its processors match GitHub's. Needs the paid plan |
| [Cloudflare Containers](https://developers.cloudflare.com/containers/platform/pricing/) | a few hours | about $75 | Same assumption. Each processor comes with 3 GB of memory |
| Claude cloud, 5 sessions | about the same as GitHub's 5 | plan usage | Same size of machine. Its network must allow huggingface.co, and each session has to stay awake |

October 2025 onward (14 months, about 1.3 billion games) must come from Lichess. With four downloads of one file at a time, that is about 2 hours a month.

## Run it

`python3 scripts/huggingface-to-pgn.py file.parquet | node scripts/analyze-dataset.cjs --out batches.jsonl`

Keep each file's result, so an interrupted run repeats only that file. `scripts/speed-test.sh` measures any other machine.
