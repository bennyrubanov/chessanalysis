// The whole contract between a contributed analysis and chessis.fun.
// The site keeps its own copy of this file and of check.cjs, so a change here
// reaches the site only when that copy is updated too. Analyses arrive by themselves.

export type Color = 'white' | 'black';
export type PieceName = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king';

export interface Move {
  /** 1 for White's first move, 2 for Black's reply, and so on. */
  readonly ply: number;
  readonly color: Color;
  /** A promoted pawn is a queen (or what it became) from its next move on. */
  readonly piece: PieceName;
  /** The piece's starting identity: 'NB' is White's b1 knight, 'pa' Black's a-pawn. Kept after promotion. */
  readonly pieceId: string;
  readonly from: string;
  readonly to: string;
  readonly captured?: PieceName;
  readonly capturedId?: string;
  readonly enPassant: boolean;
  readonly castled?: 'king' | 'queen';
  readonly promotedTo?: PieceName;
  /** False on the mating move: that one is `mate`. */
  readonly check: boolean;
  readonly mate: boolean;
}

export interface Game {
  /** The side of the player whose page this is. Null when it isn't known, or when they played themselves. */
  readonly player: Color | null;
  readonly moves: readonly Move[];
  readonly winner: Color | 'draw' | null;
  /** PGN headers by name, such as headers.TimeControl. Any of them can be missing. */
  readonly headers: Readonly<Record<string, string | undefined>>;
}

export interface Tally {
  /** Add to a counter. Counters from every game are added together. */
  count(key: string, by?: number): void;
  /** Offer this game as the record holder. The highest value wins and its game is linked. */
  record(value: number): void;
}

export interface Totals {
  readonly games: number;
  readonly record: { readonly value: number; readonly link: string } | null;
  /** A counter's total, 0 if it was never counted. */
  get(key: string): number;
  /** Every counter, highest first. */
  entries(): [string, number][];
}

export type Card =
  /** One big number. */
  | { kind: 'number'; value: number; label: string }
  /** Up to 12 labelled bars. */
  | { kind: 'bars'; bars: { label: string; value: number }[] }
  /** A chessboard shaded by count, keyed by square. `unit` is singular, such as 'checkmate'. */
  | { kind: 'board'; squares: Record<string, number>; unit: string };

export interface Example {
  /** Moves in standard notation, such as '1. e4 e5 2. Nf3'. */
  moves: string;
  result?: '1-0' | '0-1' | '1/2-1/2';
  /** Which side the page's player had. White unless you say otherwise. */
  player?: Color | null;
  headers?: Record<string, string>;
  /** Exactly the counters this one game must produce, worked out by hand. */
  counts: Record<string, number>;
  record?: number;
}

export interface Analysis {
  /** Same as the file name. */
  id: string;
  title: string;
  /** One sentence for the card. */
  description: string;
  /** Your GitHub username, credited on the site. */
  author: string;
  /** Who thought of it, if that was someone else. Any name of up to 40 characters. */
  ideaBy?: string;
  /** Their page, starting with https://. Needs `ideaBy`. */
  ideaLink?: string;
  /** Start at 1. Raise it when what is counted changes, so old results are not mixed with new ones. */
  version: number;
  /** Runs once per game. Keep nothing between games: tally is the only output. */
  game(game: Game, tally: Tally): void;
  /** Turns the totals into a card. Return null when there is nothing to show. */
  show(totals: Totals): Card | null;
  examples: Example[];
}

export const defineAnalysis = (analysis: Analysis): Analysis => analysis;

// ---- Everything below is run by the site and the checks, not by an analysis. ----

/** A person's page as a full https address, or null when it isn't one. `example.com/me` is fine. */
export function creditLink(value: string): string | null {
  const link = value.trim().replace(/^(https?:\/\/)?/i, 'https://');
  return link.length <= 200 && /^https:\/\/([a-z0-9-]+\.)+[a-z][a-z0-9-]+([/?#][^\s"'<>\\]*)?$/i.test(link) ? link : null;
}

export interface Saved {
  version: number;
  counts: Record<string, number>;
  record?: { value: number; link: string };
}
export type SavedAll = Record<string, Saved>;

/** Counters per analysis. Results share one 1 MiB database document per player. */
export const MAX_KEYS = 80;
const KEY = /^[A-Za-z0-9][A-Za-z0-9 _+-]{0,39}$/;
const SQUARE = /^[a-h][1-8]$/;
const NAMES: Record<string, PieceName> = {
  p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king',
};

type EngineMove = {
  readonly color: string; readonly piece: string; readonly uas: string;
  readonly from: string; readonly to: string; readonly flags: string;
  readonly originalString?: string; readonly promotion?: string;
  readonly capture?: { readonly type?: string; readonly uas?: string };
};

const at = <T>(map: Record<string, T>, key: string): T | undefined =>
  Object.prototype.hasOwnProperty.call(map, key) ? map[key] : undefined;

/**
 * Records in a game's PGN which side `username` had. Done once, right after that account's games are
 * downloaded, so it stays right when several accounts are analyzed together.
 */
export function markPlayer(pgn: string, username: string): string {
  const name = (side: string) => new RegExp(`^\\[${side} "(.*)"\\]\\r?$`, 'm').exec(pgn)?.[1].toLowerCase();
  const wanted = username.trim().toLowerCase();
  const white = name('White') === wanted, black = name('Black') === wanted;
  const clean = pgn.replace(/^\[PlayerSide ".*"\]\r?\n/gm, '');
  return white === black ? clean : clean.replace(/^\[White "/m, `[PlayerSide "${white ? 'white' : 'black'}"]\n[White "`);
}

/** The side markPlayer recorded, read back from a game's header lines. */
export function playerSide(metadata: readonly string[] = []): Color | null {
  return metadata.includes('[PlayerSide "white"]') ? 'white' : metadata.includes('[PlayerSide "black"]') ? 'black' : null;
}

/** Converts either repo's replay of a game into the view analyses see. Frozen, so no analysis can affect another. */
export function toGame(history: readonly { readonly move: EngineMove }[], metadata: readonly string[] = []): Game {
  const headers: Record<string, string> = Object.create(null);
  for (const line of metadata) {
    const match = /^\[(\w+) "(.*)"\]$/.exec(line.trim());
    if (match) headers[match[1]] = match[2];
  }
  const moves = history.map(({ move }, i): Move => Object.freeze({
    ply: i + 1,
    color: move.color === 'w' ? 'white' as const : 'black' as const,
    piece: NAMES[move.piece],
    pieceId: move.uas,
    from: move.from,
    to: move.to,
    captured: move.capture?.type ? NAMES[move.capture.type] : undefined,
    capturedId: move.capture?.uas,
    enPassant: move.flags.includes('e'),
    castled: move.flags.includes('k') ? 'king' as const : move.flags.includes('q') ? 'queen' as const : undefined,
    promotedTo: move.promotion ? NAMES[move.promotion] : undefined,
    check: (move.originalString ?? '').includes('+'),
    mate: (move.originalString ?? '').includes('#'),
  }));
  const winner = headers.Result === '1-0' ? 'white' : headers.Result === '0-1' ? 'black'
    : headers.Result === '1/2-1/2' ? 'draw' : null;
  return Object.freeze({ player: playerSide(metadata), moves: Object.freeze(moves), winner, headers: Object.freeze(headers) });
}

/** Runs every analysis over one batch of games. One that throws is dropped and never affects the rest. */
export function startRun(analyses: readonly Analysis[], onError: (id: string, error: unknown) => void) {
  const live = new Map(analyses.map(a => [a, { version: a.version, counts: {} } as Saved]));
  return {
    add(game: Game): void {
      const link = game.headers.Site ?? '';
      for (const [analysis, saved] of live) {
        try {
          analysis.game(game, {
            count(key, by = 1) {
              if (!KEY.test(key)) throw new Error(`Counter name not allowed: ${JSON.stringify(key)}`);
              if (!Number.isSafeInteger(by) || by < 0) throw new Error(`Counter ${key} needs a whole number, got ${by}`);
              const known = at(saved.counts, key);
              if (known === undefined && Object.keys(saved.counts).length >= MAX_KEYS)
                throw new Error(`More than ${MAX_KEYS} counters`);
              saved.counts[key] = (known ?? 0) + by;
            },
            record(value) {
              if (!Number.isFinite(value)) throw new Error(`A record needs a number, got ${value}`);
              if (!saved.record || value > saved.record.value) saved.record = { value, link };
            },
          });
        } catch (error) {
          live.delete(analysis);
          onError(analysis.id, error);
        }
      }
    },
    results(): SavedAll {
      return Object.fromEntries([...live].map(([a, saved]) => [a.id, saved]));
    },
  };
}

/** Adds batches together. An analysis missing from any batch, or on another version there, has no honest total. */
export function mergeRuns(runs: readonly (SavedAll | undefined)[]): SavedAll {
  const merged: SavedAll = {};
  const first = runs[0] ?? {};
  for (const id of Object.keys(first)) {
    const parts = runs.map(run => (run ? at(run, id) : undefined));
    if (!parts.every((part): part is Saved => part?.version === first[id].version)) continue;
    const total: Saved = { version: first[id].version, counts: {} };
    for (const part of parts) {
      for (const [key, n] of Object.entries(part.counts)) total.counts[key] = (at(total.counts, key) ?? 0) + n;
      if (part.record && (!total.record || part.record.value > total.record.value)) total.record = { ...part.record };
    }
    merged[id] = total;
  }
  return merged;
}

/** Throws unless a card is one the site can draw. */
export function validateCard(card: Card): Card {
  const good = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  const text = (value: unknown) => typeof value === 'string' && value.length > 0 && value.length <= 60;
  if (card.kind === 'number') {
    if (typeof card.value !== 'number' || !Number.isFinite(card.value) || !text(card.label))
      throw new Error('A number card needs a finite value and a label of up to 60 characters');
  } else if (card.kind === 'bars') {
    if (!Array.isArray(card.bars) || !card.bars.length || card.bars.length > 12 || !card.bars.every(b => good(b.value) && text(b.label)))
      throw new Error('Bars need 1 to 12 labels, each with a value of 0 or more');
  } else if (card.kind === 'board') {
    if (!card.squares || typeof card.squares !== 'object' || !text(card.unit) ||
        !Object.entries(card.squares).every(([sq, n]) => SQUARE.test(sq) && good(n)))
      throw new Error('A board needs a unit, and squares such as e4 with values of 0 or more');
  } else throw new Error('A card is a number, bars or a board');
  return card;
}

/** The card for saved totals, or null if there is nothing valid to show. */
export function cardFor(analysis: Analysis, saved: Saved | undefined, games: number): Card | null {
  if (!saved || saved.version !== analysis.version) return null;
  const card = analysis.show({
    games,
    record: saved.record ?? null,
    get: key => at(saved.counts, key) ?? 0,
    entries: () => Object.entries(saved.counts).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)),
  });
  return card && validateCard(card);
}
