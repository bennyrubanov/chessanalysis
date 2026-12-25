# The shared chess engine

Replays games and counts every statistic, for this repo and for [chessis.fun](https://www.chessis.fun). This is the only
copy of the code.

| File | What it does |
| --- | --- |
| `chess.ts` | Replays a game and records every move with the identity of the piece that made it, so the pawn that started on a2 is still that pawn after it promotes. A changed copy of [chess.js](https://github.com/jhlywa/chess.js) 1.0.0-beta.6 |
| `analyze.ts` | Takes a list of PGNs and returns every statistic. It replays each game once |
| `metrics/` | The statistics, one class each |
| `playerStats.ts`, `mergePlayerStats.ts` | The same counts for one player's own pieces, and adding batches of them together |
| `replays.ts` | Keeps the moves of the games behind the longest walk and the longest capture streak, so a page can replay them |
| `findOpening.ts`, `openings/` | Names an opening by the last named position the game reached. The lists are [Lichess's](https://github.com/lichess-org/chess-openings) (CC0). After replacing one, run `node scripts/build-openings.cjs` |
| `community/` | What a [community analysis](../community/README.md) can use, and the checks it must pass |

chessis.fun installs this folder at one exact commit, so a change here reaches the site only when that commit is raised:

```json
"@chessanalysis/engine": "github:bennyrubanov/chessanalysis#<commit>&path:/engine"
```

It also runs in browsers, so the TypeScript files must not import anything from Node or from outside this folder.
`tests/engine.test.ts` checks that. When a change alters what a player statistic counts, raise `PLAYER_STATS_VERSION`.

The code keeps chess.js's [license](LICENSE).
