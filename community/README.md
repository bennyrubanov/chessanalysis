# Add an analysis to chessis.fun

Have an idea for a silly (or serious) chess statistic? Write it as one small file here. Once
@bennyrubanov approves and merges your pull request, it appears on every newly analyzed player page
on [chessis.fun](https://www.chessis.fun) with your GitHub name on it. You don't need access to the
site's code.

Only have the idea? [Suggest it on the site](https://www.chessis.fun/community#suggest), no account needed, or
[open an issue](https://github.com/bennyrubanov/chessanalysis/issues/new?template=analysis-idea.md). We build the ones Benny picks.

## Write one

1. Fork this repo and run `npm install`.
2. Copy [`analyses/checkmate-squares.ts`](analyses/checkmate-squares.ts) to `analyses/your-idea.ts`.
3. Run `npm run community`. It checks your file and prints your card for 158 sample games.
   See it for your own latest games with `npm run community -- --lichess yourname` or `-- --chesscom yourname`.
4. Open a pull request. The same check runs there, and a comment shows a picture of your card.

An analysis has two parts:

- **`game`** runs once per game and counts things. `tally.count('e4')` adds one to a counter.
  `tally.record(12)` offers the game for a "highest ever" record, which links to that game.
- **`show`** turns the totals into a card: one `number`, up to 12 `bars`, or a chess `board` shaded by square.
  The site draws it, so your card matches the rest of the page in light and dark mode.

Three optional parts let it reach more of the site. They are in the kit now and the site is being taught to draw them:

- **`rank`** ranks players by one number: `rank: { label: 'corner mates', value: totals => totals.get('mates') }`. Return `null` when there is
  nothing to rank. Players with under 30 games are left out unless you set `minGames`.
- **`trophies`** (up to 3) are feats of one game: `trophies: [{ id: 'corner-pocket', name: 'Corner pocket', how: 'Mate with a knight in a corner', piece: 'n' }]`
  (`piece` is the badge: p, n, b, r, q or k),
  earned with `tally.award('corner-pocket')`. A trophy counts once a game, only for the page's player, and never in a casual game.
  Each example lists the trophies its game earns, and at least one example must earn each trophy.
- **`game.after(ply)`** is the board after a move: `after(ply).at('e4')` and `after(ply).pieces('white')`.

[`kit.ts`](../engine/community/kit.ts) lists everything a game contains: each move's piece, squares, captures, checks,
castling and promotion, plus the PGN headers. `game.player` is the side of the player whose page it is, so you can
count what *they* did: `move.color === player`. It is `null` when unknown, and those games should usually be skipped.

## Rules

- **Two or more examples you worked out by hand.** Each is a short game and the exact counts it must give.
  This is how everyone knows the statistic is right. Include a game that should count nothing, or little.
- **One file, no imports except `../kit`.** No network, files, dates or randomness.
- **Nothing remembered between games.** Games are counted in batches and added together, so averages belong in
  `show`: count the total, then divide by `totals.games`.
- **At most 80 counters** and 1 ms per game.
- **Raise `version`** when you change what an existing analysis counts, so old and new results are never mixed.

A page gets your card the next time that
player is analyzed. Contributions are under this repo's MIT licence.

## How it reaches the site

```text
your pull request → checks → Benny merges → checks again → `published` branch → next chessis.fun release
                                                                                (and checks once more)
```

[`publish-community.yml`](../.github/workflows/publish-community.yml) copies only `analyses/` to the
`published` branch, and only when Benny merged every change. To take an analysis down, revert its pull request.

The kit and the checks are in [`engine/community/`](../engine/community). The site picks up a change to them when it moves to a
newer version of the engine.

Building someone else's idea? Add `ideaBy: 'Their name'` and, if they have a page, `ideaLink: 'https://…'`. The card
credits them too. To change a credit later, open a pull request that edits it.
