import type { GameHistory, Metric, Side } from './metric';

const PIECES = ['p', 'n', 'b', 'r', 'q', 'k'] as const;
type PieceLetter = typeof PIECES[number];

/** Totals over the games that ended one way. Divide by `games`, or `ratedGames` for the rating, to compare. */
export type OutcomeTotals = {
  games: number;
  castled: number;
  moves: number;
  movesBy: Record<PieceLetter, number>;
  captures: number;
  piecesLost: number;
  queensLost: number;
  checks: number;
  promotions: number;
  enPassants: number;
  ratedGames: number;
  opponentRating: number;
};
export type Outcomes = { wins: OutcomeTotals; losses: OutcomeTotals };

export const noGames = (): OutcomeTotals => ({
  games: 0, castled: 0, moves: 0, movesBy: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 }, captures: 0, piecesLost: 0,
  queensLost: 0, checks: 0, promotions: 0, enPassants: 0, ratedGames: 0, opponentRating: 0,
});

/** What the player did in the games they won, and in the games they lost. Draws and unfinished games are left out. */
export class OutcomeMetric implements Metric {
  private outcomes: Outcomes = { wins: noGames(), losses: noGames() };

  processGame(game: GameHistory, metadata: string[], side: Side) {
    const header = (name: string) =>
      metadata.find(line => line.startsWith(`[${name} "`))?.slice(name.length + 3, -2);
    const result = header('Result');
    if (result !== '1-0' && result !== '0-1') return;
    const total = this.outcomes[(result === '1-0') === (side === 'white') ? 'wins' : 'losses'];
    const own = side === 'white' ? 'w' : 'b';

    let castled = false;
    total.games++;
    for (const { move } of game) {
      if (move.color !== own) {
        if (move.capture) {
          total.piecesLost++;
          if (move.capture.type === 'q') total.queensLost++;
        }
        continue;
      }
      total.moves++;
      total.movesBy[move.piece]++;
      if (move.capture) total.captures++;
      if (move.promotion) total.promotions++;
      if (move.flags.includes('e')) total.enPassants++;
      if (/[+#]/.test(move.originalString)) total.checks++;
      if (move.flags === 'k' || move.flags === 'q') castled = true;
    }
    if (castled) total.castled++;

    const rating = parseInt(header(side === 'white' ? 'BlackElo' : 'WhiteElo'));
    if (!isNaN(rating)) {
      total.ratedGames++;
      total.opponentRating += rating;
    }
  }

  aggregate() {
    return { outcomes: this.outcomes };
  }
}

/** Adds every batch together. Undefined when a batch was counted before this existed. */
export function mergeOutcomes(parts: (Outcomes | undefined)[]): Outcomes | undefined {
  if (!parts.length || !parts.every(Boolean)) return undefined;
  const merged: Outcomes = { wins: noGames(), losses: noGames() };
  for (const part of parts) {
    for (const key of ['wins', 'losses'] as const) {
      const { movesBy, ...numbers } = part[key];
      for (const [name, n] of Object.entries(numbers)) merged[key][name] += n;
      for (const piece of PIECES) merged[key].movesBy[piece] += movesBy[piece];
    }
  }
  return merged;
}
