import { Chess } from '../engine/chess';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/** A random legal game that takes every promotion and en passant it can, since those are rare. */
function randomGame(next: (below: number) => number): string {
  const chess: any = new Chess();
  chess.load(START);
  const sans: string[] = [];
  for (let ply = 0; ply < 100; ply++) {
    const moves = chess._moves();
    if (!moves.length) break;
    const rare = moves.filter((move: any) => move.promotion || move.flags & 8);
    const from = rare.length ? rare : moves;
    const move = from[next(from.length)];
    sans.push(chess._moveToPlainSan(move, moves));
    chess._makeMove(move);
  }
  return sans.map((san, i) => (i % 2 ? san : `${i / 2 + 1}. ${san}`)).join(' ') + ' 1/2-1/2';
}

it('reads moves the quick way exactly as the full move generator does', () => {
  let seed = 7;
  const next = (below: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % below;
  for (let game = 0; game < 150; game++) {
    const pgn = randomGame(next);
    const slow: any = new Chess();
    slow._quickSan = () => null;
    expect(JSON.stringify(new Chess().historyGeneratorArr(pgn))).toBe(JSON.stringify(slow.historyGeneratorArr(pgn)));
  }
});

it('still rejects moves that are not legal', () => {
  const illegal = [
    '1. e4 e5 2. Ke3', // not reachable
    '1. e4 e5 2. Bxe5', // blocked
    '1. e4 e6 2. d4 Bb4+ 3. a3', // leaves the king in check
    '1. d4 e6 2. Nc3 Bb4 3. a3 a6 4. Ne4', // pinned knight
    '1. e4 a6 2. e5 b5 3. exd6', // no pawn to take
  ];
  for (const pgn of illegal) expect(() => new Chess().historyGeneratorArr(pgn)).toThrow('Invalid move');
});

it('rejects an unneeded file letter in strict mode only', () => {
  const chess: any = new Chess();
  chess.load('r1bqkbnr/ppp2ppp/2n5/1B1pP3/4P3/8/PPPP2PP/RNBQK1NR b KQkq - 2 4');
  expect(chess._moveFromSan('Nge7', true)).toBeNull();
  expect(chess._moveFromSan('Nge7', false)).toMatchObject({ piece: 'n', to: 0x14 });
  expect(chess._moveFromSan('Ne7', true)).toMatchObject({ piece: 'n', to: 0x14 });
});

it('leaves text that is not a plain move to the full reader', () => {
  const chess: any = new Chess();
  chess.load(START);
  for (const text of ['', 'e', 'e9', 'i4', 'Xf3', 'Nf3N', 'xNf3', 'N3f', 'O-O', '--', 'e4=', 'Nf3=Q', '4e', 'NNf3'])
    expect(chess._quickSan(text)).toBeNull();
  expect(chess._quickSan('Nf3')).toMatchObject({ piece: 'n', from: 0x76, to: 0x55 });
});
