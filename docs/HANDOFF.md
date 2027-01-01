# Where this repo stands

Updated: 2027-01-01 Claude Code

- **`engine/` holds the replay, the statistics, opening names and the community kit.** Everything here uses it, and chessis.fun installs it at one pinned commit. About 1.7 times faster since [#76](https://github.com/bennyrubanov/chessanalysis/pull/76), with identical totals. See [engine/README.md](../engine/README.md).
- **`src/aggregate_analysis.ts` adds batches together correctly.** `tests/aggregate.test.ts` checks that batches added together give what one run over every game gives. Whole-dataset totals made before this change need a new run.
- **All of Lichess is counted.** See [FULL-LICHESS](FULL-LICHESS.md), [FINDINGS](FINDINGS.md) and [EARLIER-RUNS](EARLIER-RUNS.md). A Lichess-wide average for a community analysis is not built yet: start with one month, and add approved ones to the next full count.
- **Community analyses are live.** [community/README.md](../community/README.md) is the process. Merging one publishes it, so the owner approves each.
- **The counting jobs start only by hand** on GitHub, and a test fails if a push could start them.
- **Two records read one higher than you might expect.** The queen in [icop63py](https://lichess.org/icop63py) captures 15 pieces and then mates: a streak counts the mating move as taking the king, so it says 16. The knight in [sTeyyfw1](https://lichess.org/sTeyyfw1) counts 301 for 300 moves, not explained yet.
- **Security warnings are at zero**, and a [daily check](SECURITY-CHECK.md) keeps watch and opens a pull request for new ones.
- **Record games and trophies are on chessis.fun** since December 31, 2026. Rivals and swings are counted but not shown there yet. A player's stats keep the moves of their two record games (`engine/replays.ts`), the trophies they found (`engine/trophies.ts`), their biggest swings and their rivals. A new trophy, or a changed one, gets its own number in `TROPHY_SINCE`, so older pages keep the rest.
- **Open:** [#60](https://github.com/bennyrubanov/chessanalysis/pull/60) adds a README summary. Many old branches need a check for unique work before anyone deletes them.

The step-by-step plan is in the private site repo, `docs/handoff/shared-engine.md`. Update this file in the same pull request as any change that makes it stale.
