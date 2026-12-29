# Counting every Lichess game

**Done on December 28, 2026:** all 167 months from January 2013 to November 2026 are counted, and every one matches Lichess's own count. 8,410,854,903 games were read, and 8,388,460,622 of them have moves. Five GitHub runners took 58 hours for the first 7.6 billion, at no cost. Reads are in [the evidence tracker](evidence/full-lichess.md).

The rest of this page was measured on December 25, before the run.

- **Size:** 8,410,854,903 standard rated games through November 2026 ([Lichess's counts](https://database.lichess.org/standard/counts.txt)). About 95 million more arrive each month.
- **The limit was the download.** database.lichess.org gave a GitHub runner about 1.2 MB a second, and about 1 MB a second each to four downloads at once. One month is about 31 GB, so about 7 hours on one download.
- **The way round it:** Lichess's [copy on Hugging Face](https://huggingface.co/datasets/Lichess/standard-chess-games) gave the same kind of runner 183 MB a second. It covers January 2013 through September 2025, about 7.1 billion games, in files of up to about 1.4 million games. For January 2013 it gave the same totals as Lichess's own file.
- **Real speed:** one 4-vCPU GitHub runner downloaded, converted and counted 1,394,617 games from January 2025 in 110 seconds, about 12,700 a second. A slower one did about 7,000.

| Where | Time for the Hugging Face part | Cost | Notes |
| --- | --- | --- | --- |
| GitHub, 5 runners | 31 to 57 hours | $0 | [Terms](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features) bar disproportionate load. 160 to 280 runner-hours in all |
| GitHub, 20 runners | 8 to 14 hours | $0 | The most a free account can run at once |
| [Railway](https://railway.com/pricing) Hobby | a few hours | about $25 to $45 | If its processors match GitHub's. Needs the paid plan |
| [Cloudflare Containers](https://developers.cloudflare.com/containers/platform/pricing/) | a few hours | about $75 to $135 | Same assumption. Each processor comes with 3 GB of memory |
| Claude cloud, 5 sessions | about the same as GitHub's 5 | plan usage | Same size of machine. Its network must allow huggingface.co, and each session has to stay awake |

October 2025 through August 2026 are in [another copy](https://huggingface.co/datasets/thomasd1/aix-lichess-database), in the Aix format. The first 200,000 games of August 2025 gave identical totals from both copies. Months after that must come from Lichess: with four downloads of one file at a time, about 2 hours each.

Counting speed on the same 123,240 games: Apple M2 Max 25,400 a second, a Claude cloud session 15,400, Codex cloud 12,200, Antigravity cloud 7,100. Codex needs a click to start each run, and Antigravity's cloud runs only start by hand.

## Run it

`bash scripts/count-copy.sh 2024-01 0 1` counts one month and fails if any game goes missing.
`.github/workflows/full-lichess.yml` runs every month, once a commit says to.

To add a new month from Lichess's own site, list it in `.github/newest-months-run` (`newest-months.yml` counts it in 2 to 6 hours). Then put that run's number in `.github/merge-months-run`, and `merge-months.yml` adds its batches into one small file and prints it in the log. Both start from pushes to the branch named in them. `scripts/check-full-count.py` compares every month with Lichess's list.

Restarting that branch from main and force-pushing it can start all three workflows again, a whole recount included. It happened on December 29, 2026 and was cancelled within minutes. After such a push, check the Actions page and cancel them.

Two traps, both now fail the count instead of passing quietly:

- The Hugging Face copies of March 2018 and October 2024 number their moves wrongly, so the engine reads no moves. Count those from Lichess: `SOURCE=lichess bash scripts/count-copy.sh 2018-03 0 1`.
- A failed download could end as zero games read of zero expected.

Keep each file's result, so an interrupted run repeats only that file. `scripts/speed-test.sh` measures any other machine.
