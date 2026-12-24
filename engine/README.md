# The shared chess engine

`chess.ts` replays a game and records every move with the identity of the piece that made it, so the pawn that
started on a2 is still that pawn after it promotes. It is a changed copy of
[chess.js](https://github.com/jhlywa/chess.js) 1.0.0-beta.6 and keeps its [license](LICENSE).

This is meant to be the only copy. The analyses in this repo use it through `src/cjsmin/chess.ts`, and
[chessis.fun](https://www.chessis.fun) is moving to install this folder at one exact commit:

```json
"@chessanalysis/engine": "github:bennyrubanov/chessanalysis#<commit>&path:/engine"
```

A change here reaches the site only when that commit is raised. The code also runs in browsers, so it must not
import anything from Node or from the rest of this repo. `tests/engine.test.ts` checks that.
