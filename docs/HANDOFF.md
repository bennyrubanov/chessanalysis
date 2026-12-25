# Where this repo stands

Updated: 2026-12-24 Claude Code

- **`engine/` holds the replay, the statistics, opening names and the community kit.** Everything here uses it, and chessis.fun is moving to install it. See [engine/README.md](../engine/README.md).
- **`src/aggregate_analysis.ts` still has known errors.** It adds the first batch's moves and distances twice, reports average distances as 0, and leaves out later games that tie for most queens. Replace it with the site's tested merge before rerunning the whole dataset.
- **Community analyses are live.** [community/README.md](../community/README.md) is the process. Merging one publishes it, so the owner approves each.
- **Open:** [#60](https://github.com/bennyrubanov/chessanalysis/pull/60) adds a README summary. Many old branches need a check for unique work before anyone deletes them.

The step-by-step plan is in the private site repo, `docs/handoff/shared-engine.md`. Update this file in the same pull request as any change that makes it stale.
