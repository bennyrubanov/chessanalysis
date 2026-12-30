import openings from './openings/openings.json';

type Ply = { board: ({ type: string; color: string } | undefined | null)[] };

const names = openings as Record<string, string>;
// No named line is longer than this, so later positions need no lookup.
const LONGEST_LINE = 36;

/** The pieces as in a FEN, and the side to move after `ply` half-moves. */
export function positionKey(board: Ply['board'], ply: number): string {
  let key = '';
  let empty = 0;
  for (let square = 0; square < 120; square++) {
    if (square & 0x88) {
      // Off the 0x88 board: close the rank, then jump to the next one.
      if (empty) key += empty;
      empty = 0;
      key += '/';
      square += 7;
      continue;
    }
    const piece = board[square];
    if (!piece) {
      empty++;
      continue;
    }
    if (empty) key += empty;
    empty = 0;
    key += piece.color === 'w' ? piece.type.toUpperCase() : piece.type;
  }
  if (empty) key += empty;
  return key + (ply % 2 ? ' b' : ' w');
}

/** A quick number for the same position, so that most positions need no text key. */
function positionHash(board: Ply['board']): number {
  let hash = 0;
  for (let square = 0; square < 120; square++) {
    if (square & 0x88) {
      square += 7;
      continue;
    }
    const piece = board[square];
    if (piece) hash = (Math.imul(hash, 31) + piece.type.charCodeAt(0) * 256 + square + (piece.color === 'w' ? 128 : 0)) | 0;
  }
  return hash;
}

/** The hash of every named position. Two positions can share one, so a match is still looked up by its key. */
const named = new Set(Object.keys(names).map(key => {
  const board: Ply['board'] = [];
  key.split(' ')[0].split('/').forEach((row, rank) => {
    let file = 0;
    for (const char of row) {
      if (char >= '1' && char <= '8') file += Number(char);
      else board[rank * 16 + file++] = { type: char.toLowerCase(), color: char === char.toLowerCase() ? 'b' : 'w' };
    }
  });
  return positionHash(board);
}));

/**
 * The last named position the game reached, whatever move order led to it.
 * This is how Lichess asks for its list to be used:
 * https://github.com/lichess-org/chess-openings#readme
 */
export function findOpening(history: Ply[]): string {
  for (let ply = Math.min(history.length, LONGEST_LINE); ply > 0; ply--) {
    const { board } = history[ply - 1];
    if (!named.has(positionHash(board))) continue;
    const name = names[positionKey(board, ply)];
    if (name) return name;
  }
  return '';
}
