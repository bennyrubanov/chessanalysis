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

/**
 * The last named position the game reached, whatever move order led to it.
 * This is how Lichess asks for its list to be used:
 * https://github.com/lichess-org/chess-openings#readme
 */
export function findOpening(history: Ply[]): string {
  for (let ply = Math.min(history.length, LONGEST_LINE); ply > 0; ply--) {
    const name = names[positionKey(history[ply - 1].board, ply)];
    if (name) return name;
  }
  return '';
}
