import type { GameHistory, Metric, Side } from './metric';

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
/** A lead or deficit has to last this many moves by either side, so a trade in progress is not one. */
const HELD = 4;
/** A rook. Smaller swings are ordinary. */
export const BIG_SWING = 5;

/** The biggest swing of its kind, in pawns of material, and the game it happened in. */
export type Swing = { value: number; link: string };
export type Swings = {
  /** Won from this far behind. */
  comeback: Swing | null;
  /** Lost from this far ahead. */
  thrown: Swing | null;
  /** Games won from a rook or more behind, and lost from a rook or more ahead. */
  comebacks: number;
  throws: number;
};

/** How far ahead and behind in material the player was at most, counting only what lasted. */
export function materialSwing(game: GameHistory, side: Side) {
  const own = side === 'white' ? 'w' : 'b';
  const recent: number[] = [];
  let balance = 0;
  let ahead = 0;
  let behind = 0;
  for (const { move } of game) {
    const sign = move.color === own ? 1 : -1;
    if (move.capture) balance += sign * VALUE[move.capture.type];
    if (move.promotion) balance += sign * (VALUE[move.promotion] - 1);
    recent.push(balance);
    if (recent.length > HELD) recent.shift();
    if (recent.length === HELD) {
      ahead = Math.max(ahead, Math.min(...recent));
      behind = Math.max(behind, -Math.max(...recent));
    }
  }
  return { ahead, behind };
}

/** The player's biggest comeback and biggest thrown lead. Draws and unfinished games are left out. */
export class SwingMetric implements Metric {
  private swings: Swings = { comeback: null, thrown: null, comebacks: 0, throws: 0 };

  processGame(game: GameHistory, metadata: string[], side: Side) {
    const header = (name: string) =>
      metadata.find(line => line.startsWith(`[${name} "`))?.slice(name.length + 3, -2);
    const result = header('Result');
    if (result !== '1-0' && result !== '0-1') return;
    const won = (result === '1-0') === (side === 'white');
    const { ahead, behind } = materialSwing(game, side);
    const value = won ? behind : ahead;
    if (!value) return;
    const kind = won ? 'comeback' : 'thrown';
    if (value > (this.swings[kind]?.value ?? 0)) this.swings[kind] = { value, link: header('Site') ?? '' };
    if (value >= BIG_SWING) this.swings[won ? 'comebacks' : 'throws']++;
  }

  aggregate() {
    return { swings: this.swings };
  }
}

/** Adds every batch together. Undefined when a batch was counted before this existed. */
export function mergeSwings(parts: (Swings | undefined)[]): Swings | undefined {
  if (!parts.length || !parts.every(Boolean)) return undefined;
  const merged: Swings = { comeback: null, thrown: null, comebacks: 0, throws: 0 };
  for (const part of parts) {
    for (const kind of ['comeback', 'thrown'] as const) {
      if (part[kind] && part[kind].value > (merged[kind]?.value ?? 0)) merged[kind] = { ...part[kind] };
    }
    merged.comebacks += part.comebacks;
    merged.throws += part.throws;
  }
  return merged;
}
