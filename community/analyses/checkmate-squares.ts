import { defineAnalysis } from '../kit';

export default defineAnalysis({
  id: 'checkmate-squares',
  title: 'Where kings get checkmated',
  description: 'The square each losing king was standing on when it was checkmated.',
  author: 'bennyrubanov',
  version: 1,

  game({ moves }, tally) {
    const last = moves[moves.length - 1];
    if (!last?.mate) return;
    const loser = last.color === 'white' ? 'black' : 'white';
    // Castling is a king move too, so `to` is always the king's own square.
    const kingMoves = moves.filter((move) => move.color === loser && move.piece === 'king');
    const home = loser === 'white' ? 'e1' : 'e8';
    tally.count(kingMoves.length ? kingMoves[kingMoves.length - 1].to : home);
  },

  show(totals) {
    const squares = totals.entries();
    if (!squares.length) return null;
    return { kind: 'board', squares: Object.fromEntries(squares), unit: 'checkmate' };
  },

  examples: [
    // Fool's mate: White's king never moved.
    { moves: '1. f3 e5 2. g4 Qh4#', result: '0-1', counts: { e1: 1 } },
    // Black's king stepped to e7 and was mated there.
    { moves: '1. e4 e5 2. Qh5 Ke7 3. Qxe5#', result: '1-0', counts: { e7: 1 } },
    // Nobody was checkmated.
    { moves: '1. e4 e5', result: '1/2-1/2', counts: {} },
  ],
});
