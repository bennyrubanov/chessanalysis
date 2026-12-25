import type { GameHistory, Metric, Side } from './metric';

type Record3 = { wins: number; draws: number; losses: number };
/** One opening, split by the color the player had: [wins, draws, losses]. */
export type PlayerOpening = { white: number[]; black: number[] };

const OUTCOMES: (keyof Record3)[] = ['wins', 'draws', 'losses'];
const ALL = { wins: 0, draws: 0, losses: 0 };

/** Results, ratings and openings from one player's point of view. Only runs on games where their side is known. */
export class PlayerRecordMetric implements Metric {
  private games: Record<Side, number> = { white: 0, black: 0 };
  private results: Record<Side, Record3> = { white: { ...ALL }, black: { ...ALL } };
  private openings = new Map<string, PlayerOpening>();
  private ratings = { games: 0, player: 0, opponent: 0 };
  private bongclouds = 0;

  processGame(_game: GameHistory, metadata: string[], side: Side, opening?: string) {
    this.games[side]++;
    const header = (name: string) =>
      metadata.find(line => line.startsWith(`[${name} "`))?.slice(name.length + 3, -2);

    const result = header('Result');
    const slot = result === '1/2-1/2' ? 1
      : result === '1-0' ? (side === 'white' ? 0 : 2)
      : result === '0-1' ? (side === 'black' ? 0 : 2) : -1;
    if (slot >= 0) this.results[side][OUTCOMES[slot]]++;

    if (opening) {
      if (!this.openings.has(opening)) this.openings.set(opening, { white: [0, 0, 0], black: [0, 0, 0] });
      if (slot >= 0) this.openings.get(opening)[side][slot]++;
      // White is the side that plays the Bongcloud.
      if (side === 'white' && opening.toLowerCase() === 'bongcloud attack') this.bongclouds++;
    }

    const [white, black] = [parseInt(header('WhiteElo')), parseInt(header('BlackElo'))];
    if (!isNaN(white) && !isNaN(black)) {
      this.ratings.games++;
      this.ratings.player += side === 'white' ? white : black;
      this.ratings.opponent += side === 'white' ? black : white;
    }
  }

  aggregate() {
    return {
      games: this.games,
      results: this.results,
      ratings: this.ratings,
      bongcloudAppearances: this.bongclouds,
      openings: Object.fromEntries(this.openings),
    };
  }
}
