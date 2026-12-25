import type { GameHistory, Metric, Side } from './metric';

const PIECES = ['p', 'n', 'b', 'r', 'q', 'k'] as const;
const SIDES: Side[] = ['white', 'black'];
export type MatePiece = typeof PIECES[number];
/** By the color the player had, then by the piece that gave mate. */
export type MateCounts = Record<Side, Record<MatePiece, number>>;
export type Checkmates = { gave: MateCounts; suffered: MateCounts };

const none = (): MateCounts => ({
  white: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
  black: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
});
export const noCheckmates = (): Checkmates => ({ gave: none(), suffered: none() });

/**
 * Checkmates the player gave and suffered. A promoted queen counts as a queen here, while `mateAndAssistMap`
 * credits the pawn it was. The last piece to move gets the mate, even when it uncovered the check.
 */
export class CheckmateMetric implements Metric {
  private checkmates = noCheckmates();

  processGame(game: GameHistory, _metadata: string[], side: Side) {
    const { move } = game[game.length - 1];
    if (!move.originalString.includes('#')) return;
    const own = move.color === (side === 'white' ? 'w' : 'b');
    this.checkmates[own ? 'gave' : 'suffered'][side][move.promotion ?? move.piece]++;
  }

  aggregate() {
    return { checkmates: this.checkmates };
  }
}

/** Adds every batch together. Undefined when a batch was counted before this existed. */
export function mergeCheckmates(parts: (Checkmates | undefined)[]): Checkmates | undefined {
  if (!parts.length || !parts.every(Boolean)) return undefined;
  const merged = noCheckmates();
  for (const part of parts) {
    for (const way of ['gave', 'suffered'] as const) {
      for (const side of SIDES) {
        for (const piece of PIECES) merged[way][side][piece] += part[way][side][piece];
      }
    }
  }
  return merged;
}
