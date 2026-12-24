'use strict';
// Where the preview's games come from. Every function returns one PGN string per game.
const LIMIT = 300;
const headers = { 'User-Agent': 'chessanalysis-community-preview' };

const splitGames = text => text.split(/\r?\n(?=\[Event )/).map(game => game.trim())
  .filter(game => game.startsWith('[Event ') && /^1\./m.test(game));

/** Bundled Lichess games between many people. "The player" is White in the first, Black in the second, and so on. */
const sampleGames = text => splitGames(text).map((game, i) =>
  game.replace(/^\[White "/m, `[PlayerSide "${i % 2 ? 'black' : 'white'}"]\n[White "`));

// Chess960 and other variants start from different positions, which the replay does not support.
const standard = pgn => !/^\[(?:FEN|SetUp) /m.test(pgn) && !/^\[Variant "(?!Standard")/m.test(pgn);

async function get(url, type) {
  const response = await fetch(url, { headers: { ...headers, Accept: type }, signal: AbortSignal.timeout(60_000) });
  if (response.status === 404) throw new Error('No account with that username');
  if (!response.ok) throw new Error(`${new URL(url).hostname} answered ${response.status}`);
  return response;
}

async function lichessGames(username) {
  const response = await get(`https://lichess.org/api/games/user/${username}?max=${LIMIT}&opening=true`, 'application/x-chess-pgn');
  return splitGames(await response.text()).filter(standard);
}

async function chesscomGames(username) {
  const { archives } = await (await get(`https://api.chess.com/pub/player/${username.toLowerCase()}/games/archives`, 'application/json')).json();
  const found = [];
  for (const month of archives.reverse()) { // One at a time, as Chess.com asks.
    if (!month.startsWith('https://api.chess.com/')) continue;
    const { games } = await (await get(month, 'application/json')).json();
    for (const game of games.reverse()) {
      if (game.rules !== 'chess' || !game.pgn || !standard(game.pgn) || !/^1\./m.test(game.pgn)) continue;
      // The site puts the game's address in Site. Chess.com keeps it in Link.
      found.push(game.pgn.replace(/^\[Site ".*"\]$/m, `[Site "${game.url}"]`));
      if (found.length === LIMIT) return found;
    }
  }
  return found;
}

module.exports = { splitGames, sampleGames, lichessGames, chesscomGames };
