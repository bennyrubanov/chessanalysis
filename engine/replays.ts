import type { GameHistory } from './metrics/metric';

/** A whole game, kept so that the page can replay it without asking Chess.com or Lichess again. */
export interface SavedGame {
  link: string;
  white: string;
  black: string;
  /** Id of the piece the game is remembered for, such as "NB" or "pf". */
  piece: string;
  /** Squares walked, or pieces taken in a row. */
  count: number;
  /** "e2e4", or "a7a8q" for a promotion. */
  moves: string[];
  /** The same moves as written: "e4", "a8=Q". */
  san: string[];
}
export type ReplayKind = 'walk' | 'streak';
/** Saved as text: lists of moves would use up a saved page's index entries. */
export type SavedReplays = Partial<Record<ReplayKind, string>>;

const header = (metadata: string[], name: string) =>
  metadata.find(line => line.startsWith(`[${name} "`))?.slice(name.length + 3, -2) ?? '';

export function saveGame(history: GameHistory, metadata: string[], piece: string, count: number): string {
  return JSON.stringify({
    link: header(metadata, 'Site'), white: header(metadata, 'White'), black: header(metadata, 'Black'), piece, count,
    moves: history.map(({ move }) => move.from + move.to + (move.promotion ?? '')).join(' '),
    san: history.map(({ move }) => move.originalString).join(' '),
  });
}

/** Null for anything that is not a complete saved game, so a damaged page only loses its replay. */
export function readGame(saved: unknown): SavedGame | null {
  if (typeof saved !== 'string') return null;
  try {
    const game = JSON.parse(saved);
    const moves = game.moves.split(' '), san = game.san.split(' ');
    if (moves.length !== san.length || !moves.every((move: string) => /^[a-h][1-8][a-h][1-8][nbrq]?$/.test(move))) return null;
    if (!/^[pnbrqk][a-h]?$/i.test(game.piece) || !Number.isFinite(game.count)) return null;
    return { ...game, link: /^https:\/\//.test(game.link) ? game.link : '', white: String(game.white), black: String(game.black), moves, san };
  } catch {
    return null;
  }
}

/** The best of each kind. The first of a tie stays, like the game links beside it. */
export function mergeReplays(parts: (SavedReplays | undefined)[], best: Record<ReplayKind, number>): SavedReplays {
  const merged: SavedReplays = {};
  for (const kind of ['walk', 'streak'] as const) {
    // A batch analyzed before games were saved may hold the record. Then no replay is better than a lesser one.
    const found = parts.map(part => part?.[kind]).find(saved => readGame(saved)?.count === best[kind]);
    if (found) merged[kind] = found;
  }
  return merged;
}
