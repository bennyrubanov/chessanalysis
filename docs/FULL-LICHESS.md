# Counting every Lichess game

Options compared on December 25, 2026. Nothing is rented or started. Reads are in [the evidence tracker](evidence/full-lichess.md).

- **Size:** 8,410,854,903 standard rated games from January 2013 through November 2026 ([Lichess's counts](https://database.lichess.org/standard/counts.txt)). About 95 million more arrive each month. The download is over 2 TB.
- **Speed used below:** the faster engine is about 2.8 times the old one. The first 200,000-game trial on a GitHub runner did about 2,080 games a second with the old engine, download included, so the table assumes about 5,800 with the new one. A second trial took about 152 seconds instead of 97, so GitHub's machines vary. That is about 1,600 vCPU-hours for every game. A cloud container did 15,400, which would be about 600.
- **Not measured:** how fast database.lichess.org serves large or parallel downloads. It could be the real limit everywhere below.

| Where | Time | Cost | Notes |
| --- | --- | --- | --- |
| GitHub, old engine | 47 days on one runner, 2 to 3 on 20 | $0 | A month would take about 13 hours, over the 6-hour job limit |
| GitHub, faster engine | 17 days on one, about 20 hours on 20 | $0 | A month takes about 4.5 hours. [Terms](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features) bar disproportionate load and may suspend an account |
| [Railway](https://railway.com/pricing) Hobby, 288 vCPUs | 2 to 6 hours of counting | about $20 to $60 | Needs the paid plan and a small container |
| [Cloudflare Containers](https://developers.cloudflare.com/containers/platform/pricing/) | about the same | about $60 to $165 | Needs the $5 plan, and more setup |
| AWS spot, 192 vCPUs | 3 to 9 hours | about $10 to $25 at $3 an hour | Needs a raised quota. The machine can be taken back mid-run |
| Hetzner, 48 vCPUs | 13 to 34 hours | about €17 to €46 | Its cheap 16-vCPU machines were sold out. New accounts have a low limit for the first month |
| Claude cloud sessions | about 6 days on one, 15 hours on 10 | plan usage | Four vCPUs at the 15,400 measured above. The network must allow database.lichess.org, and each session has to stay awake |

## Plan

1. Merge the faster engine.
2. Count one full month on GitHub and record the download speed.
3. Rent for the back catalogue, then add each new month on GitHub.

Save each month's result separately, so an interrupted run repeats one month at most.
