# Where this repo stands

Updated: 2026-12-31 Claude Code

- **`engine/` holds the replay, the statistics, opening names and the community kit.** Everything here uses it, and chessis.fun installs it at one pinned commit. About 1.7 times faster since [#76](https://github.com/bennyrubanov/chessanalysis/pull/76), with identical totals. See [engine/README.md](../engine/README.md).
- **`src/aggregate_analysis.ts` adds batches together correctly.** `tests/aggregate.test.ts` checks that batches added together give what one run over every game gives. Whole-dataset totals made before this change need a new run.
- **All of Lichess is counted.** See [FULL-LICHESS](FULL-LICHESS.md), [FINDINGS](FINDINGS.md) and [EARLIER-RUNS](EARLIER-RUNS.md). A Lichess-wide average for a community analysis is not built yet: start with one month, and add approved ones to the next full count.
- **Community analyses are live.** [community/README.md](../community/README.md) is the process. Merging one publishes it, so the owner approves each.
- **The counting jobs start only by hand** on GitHub, and a test fails if a push could start them.
- **Two records are one too high, not explained yet:** the queen that captured 15 pieces in [icop63py](https://lichess.org/icop63py) counts as a streak of 16, and the knight that moved 300 times in [sTeyyfw1](https://lichess.org/sTeyyfw1) as 301.
- **Security warnings are at zero**, and a [daily check](SECURITY-CHECK.md) keeps watch and opens a pull request for new ones.
- **Waiting for the next chessis.fun design update:** [#68](https://github.com/bennyrubanov/chessanalysis/pull/68) keeps the moves of a player's two record games, and [#70](https://github.com/bennyrubanov/chessanalysis/pull/70) finds trophies, swings and rivals. Merge them first, then raise the site's pinned commit.
- **Open:** [#60](https://github.com/bennyrubanov/chessanalysis/pull/60) adds a README summary. Many old branches need a check for unique work before anyone deletes them.

The step-by-step plan is in the private site repo, `docs/handoff/shared-engine.md`. Update this file in the same pull request as any change that makes it stale.
