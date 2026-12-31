import type { GameHistory, Side } from './metrics/metric';

// Rare feats a player pulled off in their own games. The engine only finds them: what each is called and worth
// is up to whoever shows them.
export const TROPHY_IDS = [
  'scholars-mate',
  'back-rank-mate',
  'quick-mate',
  'knight-mate',
  'promotion-mate',
  'pawn-mate',
  'double-check-mate',
  'king-hunt',
  'smothered-mate',
  'underpromotion-mate',
  'king-mate',
  'castling-mate',
  'en-passant-mate',
  'corner-knight-mate',
  'bishop-knight-mate',
  'upset',
  'comeback',
  'no-queen',
  'marathon',
  'pacifist',
  'bongcloud',
  'giant-killer',
  'pawns-only',
  'full-army',
  'king-walk',
  'en-passant',
  'royal-fork',
  'underpromotion',
  'family-fork',
  'rampage',
  'three-queens',
  'zigzag',
  'stalemate-escape',
  'four-corners',
  'pawn-tower',
  'pawn-wall',
] as const;

export type TrophyId = (typeof TROPHY_IDS)[number];

/**
 * Raise when a trophy is added or what earns one changes, and give that trophy the new number in TROPHY_SINCE.
 * Every other trophy keeps what older results found, so adding one never takes the rest away.
 */
export const TROPHY_VERSION = 1;

/** The version each trophy was added in, or last changed in. A trophy not listed here is from version 1. */
export const TROPHY_SINCE: Partial<Record<TrophyId, number>> = {};

export interface TrophyRules {
  version: number;
  since: Partial<Record<string, number>>;
}
const CURRENT: TrophyRules = { version: TROPHY_VERSION, since: TROPHY_SINCE };

/** Saved with a player's results as `trophies`. Trophies not found are left out. */
export interface SavedTrophies {
  /** The TROPHY_VERSION these games were counted with: every trophy from that version or earlier was looked for. */
  version: number;
  /** Rated games in which the player's side was known. */
  games: number;
  /** How many games earned each trophy, and one of them. */
  found: Partial<Record<TrophyId, { times: number; link: string }>>;
}

type Board = GameHistory[number]['board'];

// The engine's board has 16 slots a row, eighth rank first. A slot with bit 0x88 set is off the board.
const slot = (square: string) => (8 - Number(square[1])) * 16 + square.charCodeAt(0) - 97;
const onBoard = (at: number) => at >= 0 && (at & 0x88) === 0;
const KNIGHT = [-33, -31, -18, -14, 14, 18, 31, 33];
const DIAGONAL = [-17, -15, 15, 17];
const STRAIGHT = [-16, -1, 1, 16];
const AROUND = [...DIAGONAL, ...STRAIGHT];
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const QUEEN_DOWN = -VALUE.q;

function each(board: Board, visit: (piece: Board[number], at: number) => void) {
  for (let at = 0; at < 120; at++) if (onBoard(at) && board[at]) visit(board[at], at);
}

function kingOf(board: Board, color: string) {
  let found = -1;
  each(board, (piece, at) => { if (piece.type === 'k' && piece.color === color) found = at; });
  return found;
}

/** How many of `color`'s pieces, other than the king, attack a square. */
function attackers(board: Board, target: number, color: string) {
  let n = KNIGHT.filter(step => {
    const piece = onBoard(target + step) && board[target + step];
    return piece && piece.color === color && piece.type === 'n';
  }).length;
  for (const step of AROUND) {
    const straight = STRAIGHT.includes(step);
    for (let at = target + step, far = false; onBoard(at); at += step, far = true) {
      const piece = board[at];
      if (!piece) continue;
      // A white pawn attacks the row above it, so it stands one row below: a positive step.
      const pawn = piece.type === 'p' && !far && !straight && step > 0 === (color === 'w');
      if (piece.color === color && (piece.type === 'q' || piece.type === (straight ? 'r' : 'b') || pawn)) n++;
      break;
    }
  }
  return n;
}

/** The trophies one player earned in one finished game. `stalemate` says if the last position is one. */
export function trophiesIn(
  history: GameHistory, metadata: readonly string[], side: Side, stalemate: () => boolean,
): Set<TrophyId> {
  const earned = new Set<TrophyId>();
  const me = side === 'white' ? 'w' : 'b';
  const them = side === 'white' ? 'b' : 'w';
  const result = metadata.find(line => line.startsWith('[Result "'))?.slice(9, -2);
  const won = result === (side === 'white' ? '1-0' : '0-1');
  const farRank = side === 'white' ? '8' : '1';
  const startRank = side === 'white' ? '2' : '7';

  let balance = 0; // My material minus theirs
  let pliesDown = 0;
  let wasDown = false;
  let captures = 0;
  let streak = { piece: '', length: 0 };
  let myMoves = 0;
  let bongcloud = false;
  let kingWalked = false;
  const queens = { w: 1, b: 1 };
  const pawnCaptures = new Map<string, number>();
  const corners = new Map<string, Set<string>>([[side === 'white' ? 'RA' : 'ra', new Set([side === 'white' ? 'a1' : 'a8'])],
    [side === 'white' ? 'RH' : 'rh', new Set([side === 'white' ? 'h1' : 'h8'])]]);

  for (const { move, board } of history) {
    const mine = move.color === me;
    const sign = mine ? 1 : -1;
    if (move.capture) {
      balance += sign * VALUE[move.capture.type];
      if (move.capture.type === 'q') queens[mine ? them : me]--;
    }
    if (move.promotion) {
      balance += sign * (VALUE[move.promotion] - 1);
      if (move.promotion === 'q') queens[move.color]++;
    }
    // Two full moves, so a trade in progress is not a deficit.
    pliesDown = balance <= QUEEN_DOWN ? pliesDown + 1 : 0;
    if (pliesDown >= 4) wasDown = true;
    if (!mine) continue;

    myMoves++;
    if (move.capture) {
      captures++;
      streak = { piece: move.uas, length: streak.piece === move.uas ? streak.length + 1 : 1 };
      if (streak.length === 5) earned.add('rampage');
    } else streak = { piece: '', length: 0 };

    if (move.piece === 'p') {
      if (move.flags.includes('e')) earned.add('en-passant');
      if (move.promotion && move.promotion !== 'q') earned.add('underpromotion');
      if (queens[me] >= 3) earned.add('three-queens');
      if (move.capture) {
        const taken = (pawnCaptures.get(move.uas) ?? 0) + 1;
        pawnCaptures.set(move.uas, taken);
        if (taken === 4) earned.add('zigzag');
      }
      const to = slot(move.to);
      const isMyPawn = (at: number) => onBoard(at) && board[at]?.type === 'p' && board[at].color === me;
      if (move.capture && !move.promotion) {
        let stacked = 0;
        for (let at = to & 7; at < 128; at += 16) if (isMyPawn(at)) stacked++;
        if (stacked >= 4) earned.add('pawn-tower');
      }
      if (move.to[1] !== startRank && !move.promotion) {
        let wide = 1;
        for (let at = to - 1; isMyPawn(at); at--) wide++;
        for (let at = to + 1; isMyPawn(at); at++) wide++;
        if (wide >= 6) earned.add('pawn-wall');
      }
    } else if (move.piece === 'n') {
      const hit = new Set<string>();
      for (const step of KNIGHT) {
        const piece = onBoard(slot(move.to) + step) && board[slot(move.to) + step];
        if (piece && piece.color === them) hit.add(piece.type);
      }
      if (hit.has('k') && hit.has('q')) {
        earned.add('royal-fork');
        if (hit.has('r')) earned.add('family-fork');
      }
    } else if (move.piece === 'k') {
      if (myMoves === 2 && /^e[27]$/.test(move.to)) bongcloud = true;
      if (move.to[1] === farRank && queens[them] > 0) kingWalked = true;
    } else if (move.piece === 'r' && /^[ah][18]$/.test(move.to)) {
      const seen = corners.get(move.uas) ?? new Set<string>();
      corners.set(move.uas, seen.add(move.to));
      if (seen.size === 4) earned.add('four-corners');
    }
  }

  const { move: last, board } = history[history.length - 1];

  if (result === '1/2-1/2' && last.color === them && balance <= QUEEN_DOWN && stalemate()) earned.add('stalemate-escape');
  if (!won) return earned;

  const pieces = { w: [] as string[], b: [] as string[] };
  each(board, piece => pieces[piece.color].push(piece.type));
  const has = (color: 'w' | 'b', ...types: string[]) => pieces[color].some(type => types.includes(type));

  if (wasDown) earned.add('comeback');
  if (has(them, 'q') && !has(me, 'q')) earned.add('no-queen');
  if (!has(me, 'q', 'r', 'b', 'n') && has(them, 'q', 'r')) earned.add('pawns-only');
  if (Math.ceil(history.length / 2) >= 100) earned.add('marathon');
  if (bongcloud) earned.add('bongcloud');
  if (kingWalked) earned.add('king-walk');
  const rating = (color: string) => Number.parseInt(metadata.find(line => line.startsWith(`[${color}Elo "`))?.slice(11) ?? '', 10);
  const gap = (rating('Black') - rating('White')) * (side === 'white' ? 1 : -1);
  if (gap >= 200) earned.add('upset');
  if (gap >= 400) earned.add('giant-killer');

  if (last.color !== me || !last.originalString?.includes('#')) return earned;

  const king = kingOf(board, them);
  const kingRank = 8 - (king >> 4);
  if (!captures) earned.add('pacifist');
  if (myMoves <= 10) earned.add('quick-mate');
  if (myMoves <= 4 && last.piece === 'q' && last.to === (side === 'white' ? 'f7' : 'f2')) earned.add('scholars-mate');
  if (myMoves > 15 && pieces[me].length === 16) earned.add('full-army');
  if (side === 'white' ? kingRank <= 4 : kingRank >= 5) earned.add('king-hunt');
  if (attackers(board, king, me) >= 2) earned.add('double-check-mate');
  const mater = last.promotion ?? last.piece;
  if (kingRank === Number(farRank) && last.to[1] === farRank && (mater === 'r' || mater === 'q')) earned.add('back-rank-mate');
  if (last.promotion) {
    earned.add('promotion-mate');
    if (last.promotion !== 'q') earned.add('underpromotion-mate');
  } else if (last.piece === 'p') {
    earned.add('pawn-mate');
    if (last.flags.includes('e')) earned.add('en-passant-mate');
  } else if (last.piece === 'k') {
    earned.add(/[kq]/.test(last.flags) ? 'castling-mate' : 'king-mate');
  } else if (last.piece === 'n') {
    earned.add('knight-mate');
    if (AROUND.every(step => !onBoard(king + step) || board[king + step]?.color === them)) earned.add('smothered-mate');
    if (/^[ah][18]$/.test(last.to)) earned.add('corner-knight-mate');
  }
  if (pieces[them].length === 1 && pieces[me].length === 3 && has(me, 'b') && has(me, 'n')) earned.add('bishop-knight-mate');
  return earned;
}

const isLink = (link: unknown): link is string => typeof link === 'string' && /^https:\/\//.test(link);

// Friends can set up any position in a casual game. Games from Chess.com's monthly export do not say, and count.
const isCasual = (metadata: readonly string[]) => metadata.some(line => /^\[Event "(unrated|casual)\b/i.test(line));

/** Counts trophies over one batch of games. Casual games and games without a known side are left out. */
export function startTrophies() {
  const saved: SavedTrophies = { version: TROPHY_VERSION, games: 0, found: {} };
  return {
    add(history: GameHistory, metadata: readonly string[], side: Side | null | undefined, stalemate: () => boolean) {
      if (!side || isCasual(metadata)) return;
      saved.games++;
      const site = metadata.find(line => line.startsWith('[Site "'))?.slice(7, -2);
      for (const id of trophiesIn(history, metadata, side, stalemate)) {
        const entry = (saved.found[id] ??= { times: 0, link: isLink(site) ? site : '' });
        entry.times++;
      }
    },
    results: () => saved,
  };
}

const own = (map: object, key: string) => Object.prototype.hasOwnProperty.call(map, key);

/** Whether results counted with `version` looked for this trophy as it is defined now. */
export function trophyChecked(version: number, id: string, rules: TrophyRules = CURRENT): boolean {
  return version >= ((own(rules.since, id) && rules.since[id]) || 1);
}

/**
 * Saved trophies as this engine can use them: only the trophies those games were checked for by today's rules.
 * A trophy added or changed since is left out, which means "not looked for yet", never "not found".
 * Undefined when nothing usable was saved.
 */
export function readTrophies(saved: unknown, rules: TrophyRules = CURRENT): SavedTrophies | undefined {
  const { version, games, found } = (saved ?? {}) as Partial<SavedTrophies>;
  if (!Number.isInteger(version) || version < 1 || !(games > 0) || !found || typeof found !== 'object') return undefined;
  const read: SavedTrophies = { version: Math.min(version, rules.version), games, found: {} };
  for (const id of TROPHY_IDS) {
    const entry = own(found, id) ? found[id] : undefined;
    if (entry?.times > 0 && trophyChecked(read.version, id, rules)) read.found[id] = { times: entry.times, link: isLink(entry.link) ? entry.link : '' };
  }
  return read;
}

/** The trophies these results never looked for: added, or changed, after they were counted. */
export function trophiesNotChecked(saved: Pick<SavedTrophies, 'version'>, rules: TrophyRules = CURRENT): TrophyId[] {
  return TROPHY_IDS.filter(id => !trophyChecked(saved.version, id, rules));
}

/**
 * Adds batches together. The total is as old as its oldest batch: a trophy that batch never looked for is left
 * out of the total. Undefined when a batch has no trophies at all, because that total would be wrong.
 */
export function mergeTrophies(parts: readonly unknown[], rules: TrophyRules = CURRENT): SavedTrophies | undefined {
  const version = Math.min(...parts.map(part => (part as SavedTrophies | undefined)?.version ?? 0), rules.version);
  if (!parts.length || !Number.isInteger(version) || version < 1) return undefined;
  const total: SavedTrophies = { version, games: 0, found: {} };
  for (const part of parts as SavedTrophies[]) {
    if (!(part.games >= 0) || !part.found) return undefined;
    total.games += part.games;
    for (const id of TROPHY_IDS) {
      const entry = own(part.found, id) ? part.found[id] : undefined;
      if (!(entry?.times > 0) || !trophyChecked(version, id, rules)) continue;
      const sum = (total.found[id] ??= { times: 0, link: '' });
      sum.times += entry.times;
      sum.link ||= isLink(entry.link) ? entry.link : '';
    }
  }
  return total.games ? total : undefined;
}
