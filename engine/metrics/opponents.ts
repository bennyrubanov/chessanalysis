import type { GameHistory, Metric, Side } from './metric';

/** One opponent and the player's record against them: name, wins, draws, losses. */
export type OpponentRecord = [name: string, wins: number, draws: number, losses: number];
export type Rival = { name: string; wins: number; draws: number; losses: number };
export type Rivals = {
  /** Opponents the player loses to most, worst first. */
  nemeses: Rival[];
  /** Opponents the player beats most. */
  victims: Rival[];
  /** Opponents the player met most often. */
  regulars: Rival[];
};

/** Fewer games than this say little about two players. */
export const MIN_MEETINGS = 3;
const LISTED = 3;

/**
 * The player's record against every opponent. A batch returns all of them, because the opponent met most often
 * over the whole history need not lead in any one batch. `rivalsFrom` keeps the few that are shown.
 */
export class OpponentMetric implements Metric {
  private records = new Map<string, OpponentRecord>();

  processGame(_game: GameHistory, metadata: string[], side: Side) {
    const header = (name: string) =>
      metadata.find(line => line.startsWith(`[${name} "`))?.slice(name.length + 3, -2);
    const name = header(side === 'white' ? 'Black' : 'White')?.trim();
    const result = header('Result');
    const slot = result === '1/2-1/2' ? 2
      : result === '1-0' ? (side === 'white' ? 1 : 3)
      : result === '0-1' ? (side === 'black' ? 1 : 3) : 0;
    if (!name || name === '?' || !slot) return;
    const key = name.toLowerCase();
    if (!this.records.has(key)) this.records.set(key, [name, 0, 0, 0]);
    (this.records.get(key)[slot] as number)++;
  }

  aggregate() {
    return { opponents: [...this.records.values()] };
  }
}

/** The rivals over every batch. Undefined when a batch was counted before this existed. */
export function rivalsFrom(parts: (OpponentRecord[] | undefined)[]): Rivals | undefined {
  if (!parts.length || !parts.every(Array.isArray)) return undefined;
  const all = new Map<string, Rival>();
  for (const part of parts) {
    for (const [name, wins, draws, losses] of part) {
      const key = String(name).toLowerCase();
      const rival = all.get(key) ?? { name: String(name), wins: 0, draws: 0, losses: 0 };
      rival.wins += wins;
      rival.draws += draws;
      rival.losses += losses;
      all.set(key, rival);
    }
  }
  const games = (rival: Rival) => rival.wins + rival.draws + rival.losses;
  const met = [...all.values()].filter(rival => games(rival) >= MIN_MEETINGS);
  // Ties go to the opponent met more often, then by name, so every run lists the same ones.
  const top = (list: Rival[], lead: (rival: Rival) => number) => list
    .sort((a, b) => lead(b) - lead(a) || games(b) - games(a) || (a.name < b.name ? -1 : 1))
    .slice(0, LISTED);
  return {
    nemeses: top(met.filter(rival => rival.losses > rival.wins), rival => rival.losses - rival.wins),
    victims: top(met.filter(rival => rival.wins > rival.losses), rival => rival.wins - rival.losses),
    regulars: top([...met], games),
  };
}
