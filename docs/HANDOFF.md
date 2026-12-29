# Where this repo stands

Updated: 2026-12-29 Claude Code

- **`engine/` holds the replay, the statistics, opening names and the community kit.** Everything here uses it, and chessis.fun is moving to install it. See [engine/README.md](../engine/README.md).
- **`src/aggregate_analysis.ts` adds batches together correctly.** `tests/aggregate.test.ts` checks that batches added together give what one run over every game gives. Whole-dataset totals made before this change need a new run.
- **All of Lichess is counted.** See [FULL-LICHESS](FULL-LICHESS.md), [FINDINGS](FINDINGS.md) and [EARLIER-RUNS](EARLIER-RUNS.md). A Lichess-wide average for a community analysis is not built yet: start with one month, and add approved ones to the next full count.
- **Community analyses are live.** [community/README.md](../community/README.md) is the process. Merging one publishes it, so the owner approves each.
- **Open:** [#60](https://github.com/bennyrubanov/chessanalysis/pull/60) adds a README summary. Many old branches need a check for unique work before anyone deletes them.

The step-by-step plan is in the private site repo, `docs/handoff/shared-engine.md`. Update this file in the same pull request as any change that makes it stale.
