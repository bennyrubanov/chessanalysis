import assert from 'assert';
import analyze from '../engine/analyze';
import { mergePlayerStats } from '../engine/mergePlayerStats';
import { materialSwing } from '../engine/metrics/swings';
import { rivalsFrom } from '../engine/metrics/opponents';
import { Chess } from '../engine/chess';
import { mergeTrophies, trophiesIn, TROPHY_IDS } from '../engine/trophies';

beforeAll(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

let id = 0;
const pgn = (moves: string, side: string | null, result: string, elo = [1500, 1500], event = 'Rated Blitz game') => [`[Event "${event}"]`,
  ...(side ? [`[PlayerSide "${side}"]`] : []), `[Site "https://lichess.org/g${++id}"]`, '[White "A"]', '[Black "B"]',
  `[Result "${result}"]`, `[WhiteElo "${elo[0]}"]`, `[BlackElo "${elo[1]}"]`, '[TimeControl "180+0"]', '[ECO "A00"]',
  '[Termination "Normal"]', '', '1. ' + moves].join('\n');
const batch = async (games: string[]): Promise<any> => JSON.parse(JSON.stringify({ success: true, data: await analyze(games, {}) }));
const earned = async (...args: any[]) => Object.keys((await batch([(pgn as any)(...args)])).data.trophies.found).sort();

/** Trophies for White from a last position and the move that reached it, for endings too long to play out here. */
function ending(fen: string, move: any, { result = '1-0', stalemate = false, before = [] as any[] } = {}): Set<string> {
  const board: any[] = Array(128);
  fen.split('/').forEach((row, r) => {
    let file = 0;
    for (const c of row) {
      if (/\d/.test(c)) file += Number(c);
      else board[r * 16 + file++] = { type: c.toLowerCase(), color: c === c.toLowerCase() ? 'b' : 'w', uas: c };
    }
  });
  const step = (m: any): any => ({ board, move: { color: 'w', flags: 'n', originalString: '', uas: 'x', ...m } });
  return trophiesIn([...before.map(step), step(move)], [`[Result "${result}"]`], 'white', () => stalemate);
}
const mate = (piece: string, from: string, to: string, more?: any) => ({ piece, from, to, originalString: 'mate#', ...more });

it('real games earn exactly the trophies worked out by hand', async () => {
  const cases = [
    [['e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#', 'white', '1-0'], ['quick-mate', 'scholars-mate']],
    [['e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#', 'black', '1-0'], []],
    [['f3 e5 g4 Qh4#', 'black', '0-1'], ['pacifist', 'quick-mate']],
    // Smothered on move 6, with nothing captured.
    [['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Qe2 Ngf6 Nd6#', 'white', '1-0'], ['knight-mate', 'quick-mate', 'smothered-mate']],
    [['e4 e5 Ke2 Nf6', 'white', '1-0'], ['bongcloud']],
    [['e4 e5 Ke2 Nf6', 'white', '0-1'], []],
    [['e4 a6 e5 d5 exd6', 'white', '0-1'], ['en-passant']],
    [['e4 a6 e5 d5 exd6', 'black', '1-0'], []],
    [['a4 h5 a5 h4 a6 h3 axb7 hxg2 bxa8=N gxh1=Q', 'white', '0-1'], ['underpromotion']],
    [['a4 h5 a5 h4 a6 h3 axb7 hxg2 bxa8=N gxh1=Q', 'black', '1-0'], []],
    // The queen takes on five moves in a row, then once more. Six captures are still one rampage.
    [['e4 d5 Qg4 h5 Qxc8 a5 Qxb7 a4 Qxa8 a3 Qxb8 h4 Qxc7 h3', 'white', '0-1'], ['rampage']],
    [['d4 e5', 'white', '1-0', [1500, 1700]], ['upset']],
    [['d4 e5', 'white', '1-0', [1500, 1699]], []],
    [['d4 e5', 'black', '0-1', [1900, 1500]], ['giant-killer', 'upset']],
    [['d4 e5', 'black', '1-0', [1900, 1500]], []],
    [['d4 e5', null, '1-0', [1500, 1900]], []],
    // Black gives up the queen for a knight and a pawn, so is 6 down, not 9.
    [['e4 d5 exd5 Qxd5 Nc3 Qa5 b4 Qxb4 a3 Qxc3 dxc3 h6 h3 h5 h4', 'black', '0-1'], ['no-queen']],
    [['e4 e5 Qh5 Nf6 a3 Nxh5 a4 a6 a5 Nc6 h3', 'white', '1-0'], ['comeback', 'no-queen']],
    // White is a queen down for a move and a half when Black resigns: too short to be a comeback.
    [['d4 d5 Qd3 Nf6 Qf5 Bxf5 h3 a6', 'white', '1-0'], ['no-queen']],
  ];
  for (const [game, expected] of cases as [any[], string[]][]) assert.deepEqual(await earned(...game), expected.sort(), game.join(' | '));
});

it('checkmates', () => {
  const has = (set: Set<string>, ...ids: string[]) => ids.every(one => set.has(one));
  const castle = ending('8/8/8/8/8/5Q1Q/8/3k1RK1', mate('k', 'e1', 'g1', { flags: 'k' }));
  assert.ok(has(castle, 'castling-mate', 'king-hunt') && !castle.has('king-mate'));
  const reveal = ending('4k3/8/8/8/8/8/5K2/4R3', mate('k', 'e2', 'f2'));
  assert.ok(reveal.has('king-mate') && !reveal.has('castling-mate') && !reveal.has('king-hunt'));
  const passing = ending('8/8/3P4/8/8/8/8/K3k3', mate('p', 'e5', 'd6', { flags: 'e', capture: { type: 'p' } }));
  assert.ok(has(passing, 'pawn-mate', 'en-passant-mate', 'en-passant'));
  const under = ending('N1k5/8/8/8/8/8/8/K7', mate('p', 'a7', 'a8', { promotion: 'n' }));
  assert.ok(has(under, 'promotion-mate', 'underpromotion-mate', 'underpromotion') && !has(under, 'pawn-mate'));
  const queen = ending('Q1k5/8/8/8/8/8/8/K7', mate('p', 'a7', 'a8', { promotion: 'q' }));
  assert.ok(has(queen, 'promotion-mate', 'back-rank-mate') && !queen.has('underpromotion-mate'));
  const corner = ending('N6k/8/8/8/8/8/8/K7', mate('n', 'b6', 'a8'));
  assert.ok(has(corner, 'corner-knight-mate', 'knight-mate') && !corner.has('smothered-mate'));
  const smothered = ending('6rk/5Npp/8/8/8/8/8/K7', mate('n', 'h6', 'f7'));
  assert.ok(smothered.has('smothered-mate'));
  assert.ok(!ending('7k/5Npp/8/8/8/8/8/K7', mate('n', 'h6', 'f7')).has('smothered-mate'));
  const hard = ending('k7/8/KN6/8/4B3/8/8/8', mate('b', 'd3', 'e4'));
  assert.ok(hard.has('bishop-knight-mate'));
  assert.ok(!ending('k7/p7/KN6/8/4B3/8/8/8', mate('b', 'd3', 'e4')).has('bishop-knight-mate'));
});

it('a double check needs two attackers, and pawns attack the right way', () => {
  const double = (fen: string) => ending(fen, mate('n', 'e6', 'f8')).has('double-check-mate');
  assert.ok(double('4R3/8/5N2/8/8/8/8/K3k3') === false);
  assert.ok(double('8/8/8/8/4R3/3N4/8/K3k3')); // Rook on the file, knight from d3
  assert.ok(!double('8/8/8/8/4R3/4P3/8/K3k3')); // A pawn in the way
  assert.ok(double('8/4k3/3P4/8/4R3/8/8/K7')); // White's d6 pawn attacks e7
  assert.ok(!double('8/3P4/4k3/8/4R3/8/8/K7')); // ...but not e6 from d7
});

it('wins and moves', () => {
  assert.ok(ending('q3k3/8/8/8/8/8/4P3/4K3', { piece: 'k', from: 'd1', to: 'e1' }).has('pawns-only'));
  assert.ok(!ending('n3k3/8/8/8/8/8/4P3/4K3', { piece: 'k', from: 'd1', to: 'e1' }).has('pawns-only'));
  assert.ok(ending('4K3/8/8/8/8/8/8/k6q', { piece: 'k', from: 'e7', to: 'e8' }).has('king-walk'));
  assert.ok(ending('4k3/8/8/PPPPPP2/8/8/8/K7', { piece: 'p', from: 'c4', to: 'c5' }).has('pawn-wall'));
  assert.ok(!ending('4k3/8/8/PPP1PPP1/8/8/8/K7', { piece: 'p', from: 'c4', to: 'c5' }).has('pawn-wall'));
  const tower = { piece: 'p', from: 'b4', to: 'c5', capture: { type: 'n' } };
  assert.ok(ending('4k3/8/2P5/2P5/2P5/2P5/8/K7', tower).has('pawn-tower'));
  assert.ok(!ending('4k3/8/2P5/2P5/2P5/1P6/8/K7', tower).has('pawn-tower'));
  const fork = { piece: 'n', from: 'd5', to: 'c7' };
  assert.deepEqual([...ending('r3k3/2N5/q7/8/8/8/8/K7', fork, { result: '0-1' })].sort(), ['family-fork', 'royal-fork']);
  assert.deepEqual([...ending('n3k3/2N5/q7/8/8/8/8/K7', fork, { result: '0-1' })], ['royal-fork']);
  const rook = (to: string) => ({ piece: 'r', uas: 'RA', from: 'd4', to });
  const tour = (to: string) => ending('4k3/8/8/8/8/8/8/K7', rook(to), { result: '0-1', before: [rook('a8'), rook('h8')] });
  assert.ok(tour('h1').has('four-corners')); // It starts on a1
  assert.ok(!tour('a8').has('four-corners'));
  const taking = (to: string) => ({ piece: 'p', uas: 'PA', from: 'a2', to, capture: { type: 'p' } });
  const zigzag = (n: number) => ending('4k3/8/8/8/8/8/8/K7', { piece: 'k', from: 'b1', to: 'a1' },
    { result: '0-1', before: ['b3', 'c4', 'd5', 'e6'].slice(0, n).map(taking) });
  assert.ok(zigzag(4).has('zigzag') && !zigzag(3).has('zigzag'));
});

it('a stalemate only counts for the player who was losing and stalemated', () => {
  const lost = { color: 'b', piece: 'q', uas: 'q', from: 'd4', to: 'd3', capture: { type: 'q' } };
  const last = { color: 'b', piece: 'q', uas: 'q', from: 'd3', to: 'c2' };
  const draw = (options: any) => ending('8/8/8/8/8/8/2q5/K1k5', last, { result: '1/2-1/2', before: [lost], ...options });
  assert.ok(draw({ stalemate: true }).has('stalemate-escape'));
  assert.ok(!draw({ stalemate: false }).has('stalemate-escape'));
  assert.ok(!draw({ stalemate: true, before: [] }).has('stalemate-escape'));
});


it('batches add up, keep a game for each trophy and never mix versions', async () => {
  const games = ['white', 'black', 'white', null].map(side => pgn('e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#', side, '1-0'));
  const trophies = async (list: string[]) => (await batch(list)).data.trophies;
  const whole = await trophies(games);
  assert.deepEqual(mergeTrophies([await trophies(games.slice(0, 1)), await trophies(games.slice(1))]), whole);
  assert.equal(whole.games, 3); // One game's side is unknown
  assert.equal(whole.found['scholars-mate'].times, 2);
  assert.match(whole.found['scholars-mate'].link, /^https:\/\/lichess\.org\/g\d+$/);
  assert.equal(mergeTrophies([whole, { ...whole, version: 0 }]), undefined);
  assert.equal(mergeTrophies([whole, undefined]), undefined);
  assert.ok(Object.keys(whole.found).every(id => (TROPHY_IDS as readonly string[]).includes(id)));
});

it('casual games earn nothing on either site', async () => {
  const found = async (event: string) =>
    (await batch([pgn('e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#', 'white', '1-0', [1500, 1500], event)])).data.trophies;
  assert.ok((await found('Rated Blitz game')).found['scholars-mate']);
  assert.ok((await found('Blitz game')).found['scholars-mate']);
  for (const event of ['Unrated Blitz game', 'Casual blitz game', 'casual rapid game']) {
    assert.deepEqual(await found(event), { version: 1, games: 0, found: {} }, event);
  }
});

describe('swings', () => {
  const swing = (moves: string, side: 'white' | 'black') => materialSwing(new Chess().historyGeneratorArr(moves), side);
  const you = async (...games: string[]) => (await batch(games)).data.you;
  // White hangs the queen on move 3 and stays 9 behind for the rest.
  const queenDown = 'e4 e5 Qh5 Nf6 a3 Nxh5 a4 a6 a5 Nc6 h3';
  // Queens come off in a trade: 9 down for one move only.
  const trade = 'e4 d5 exd5 Qxd5 Nc3 Qe5+ Qe2 Qxe2+ Bxe2 a6 a3 a5';
  const pawnUp = 'e4 d5 exd5 a6 a3 a5 a4 h6 h3';

  it('measures only what lasted two full moves', () => {
    assert.deepEqual(swing(queenDown, 'white'), { ahead: 0, behind: 9 });
    assert.deepEqual(swing(queenDown, 'black'), { ahead: 9, behind: 0 });
    assert.deepEqual(swing(trade, 'white'), { ahead: 0, behind: 0 });
    assert.deepEqual(swing(pawnUp, 'white'), { ahead: 1, behind: 0 });
    assert.deepEqual(swing(pawnUp, 'black'), { ahead: 0, behind: 1 });
    // Too short to have lasted.
    assert.deepEqual(swing('e4 e5 Qh5 Nf6 a3 Nxh5 a4', 'white'), { ahead: 0, behind: 0 });
  });

  it('keeps the biggest comeback and the biggest thrown lead, with their games', async () => {
    const { swings } = await you(
      pgn(queenDown, 'white', '1-0'), pgn(queenDown, 'black', '1-0'), pgn(queenDown, 'white', '0-1'),
      pgn(queenDown, 'white', '1/2-1/2'), pgn(trade, 'white', '0-1'), pgn(queenDown, null, '1-0'));
    assert.deepEqual([swings.comeback.value, swings.thrown.value, swings.comebacks, swings.throws], [9, 9, 1, 1]);
    assert.notEqual(swings.comeback.link, swings.thrown.link);
    assert.match(swings.comeback.link, /^https:\/\/lichess\.org\/g\d+$/);
    const small = await you(pgn(pawnUp, 'white', '0-1'));
    assert.deepEqual([small.swings.thrown.value, small.swings.throws, small.swings.comeback], [1, 0, null]);
  });
});

describe('rivals', () => {
  const versus = (name: string, side: 'white' | 'black', result: string) =>
    pgn('e4 e5', side, result).replace(side === 'white' ? '[Black "B"]' : '[White "A"]', `[${side === 'white' ? 'Black' : 'White'} "${name}"]`);
  const merged = async (...batches: string[][]) => {
    const parts = await Promise.all(batches.map(async games => (await batch(games)).data.you));
    const empty = (stats: any): any => Array.isArray(stats) ? [] : stats && typeof stats === 'object'
      ? Object.fromEntries(Object.entries(stats).map(([key, value]) => [key, empty(value)])) : typeof stats === 'number' ? 0 : stats;
    return mergePlayerStats(parts, empty, () => {});
  };

  it('finds the nemesis, the favorite victim and the regular across batches', async () => {
    const games = [
      ...Array(3).fill(versus('Boss', 'white', '0-1')), versus('boss', 'black', '1-0'), versus('Boss', 'black', '0-1'),
      ...Array(4).fill(versus('Fish', 'black', '0-1')),
      ...Array(3).fill(versus('Twin', 'white', '1/2-1/2')), ...Array(3).fill(versus('Twin', 'white', '1-0')), ...Array(3).fill(versus('Twin', 'black', '1-0')),
      versus('Once', 'white', '0-1'), versus('Once', 'white', '0-1'),
      versus('Ghost', 'white', '*'),
    ];
    const whole = await merged(games);
    assert.deepEqual(whole.rivals.nemeses, [{ name: 'Boss', wins: 1, draws: 0, losses: 4 }]);
    assert.deepEqual(whole.rivals.victims, [{ name: 'Fish', wins: 4, draws: 0, losses: 0 }]);
    assert.deepEqual(whole.rivals.regulars.map((rival: any) => rival.name), ['Twin', 'Boss', 'Fish']);
    assert.equal(whole.opponents, undefined);
    // Boss leads in neither half alone.
    assert.deepEqual((await merged(games.slice(0, 2), games.slice(2))).rivals, whole.rivals);
    assert.deepEqual((await merged(games.slice(0, 7), games.slice(7, 12), games.slice(12))).rivals, whole.rivals);
  });

  it('has no total when a batch was counted before rivals existed', () => {
    assert.equal(rivalsFrom([[['A', 1, 0, 0]], undefined]), undefined);
    assert.equal(rivalsFrom([]), undefined);
    assert.deepEqual(rivalsFrom([[['A', 1, 0, 0]]]), { nemeses: [], victims: [], regulars: [] });
  });
});
