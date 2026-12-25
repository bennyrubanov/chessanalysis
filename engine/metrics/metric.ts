import { Piece, PrettyMove } from '../chess';

// Shared snapshots are immutable at every depth, including captured pieces.
type Immutable<T> = { readonly [K in keyof T]: Immutable<T[K]> };
export type GameHistory = Immutable<{ move: PrettyMove; board: Piece[] }[]>;

/** The color one player had in a game. */
export type Side = 'white' | 'black';

/** With no side, both players' pieces count. White's piece ids are uppercase, Black's lowercase. */
export const counts = (uas: string, side?: Side) =>
  !side || (uas === uas.toUpperCase()) === (side === 'white');

/**
 * Games a piece took part in. One player's a1 rook only plays when they have White, so its per-game average
 * is over those games. Without sides every piece plays every game.
 */
export const gamesWith = (uas: string, games: number, as?: Record<Side, number>) =>
  (as?.white || as?.black ? as[counts(uas, 'white') ? 'white' : 'black'] : games) || 1;

export interface Metric {
  /** `side` limits the count to that color's pieces. */
  processGame(
    game: GameHistory,
    metadata?: string[],
    side?: Side
  ): any;

  logResults?(): void;

  // Reset the maps used to track metrics
  clear?(): void;

  // Aggregate the results of the metric
  aggregate?(...args: any[]): any;
}
