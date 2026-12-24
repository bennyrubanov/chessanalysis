# Where this repo stands

Updated: 2026-12-24 Claude Code

- **`engine/` is the shared chess engine.** chessis.fun will install it at one exact commit; it still uses its own identical copy today. See [engine/README.md](../engine/README.md).
- **The statistics in `src/metrics/` have known errors.** Games without castling always count 0, some draws are counted twice, and revenge kills, kill streaks and mate assists are off. The corrected versions move into `engine/` next.
- **Community analyses are live.** [community/README.md](../community/README.md) is the process. Merging one publishes it, so the owner approves each.
- **Open:** [#60](https://github.com/bennyrubanov/chessanalysis/pull/60) adds a README summary. Many old branches need a check for unique work before anyone deletes them.

The step-by-step plan is in the private site repo, `docs/handoff/shared-engine.md`. Update this file in the same pull request as any change that makes it stale.
