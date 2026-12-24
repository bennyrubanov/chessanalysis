import { defineAnalysis } from '../kit';

export default defineAnalysis({
  id: 'checkmate-squares',
  title: 'Favorite squares to get checkmated on',
  description: "Where this player's king was standing each time it was checkmated.",
  author: 'bennyrubanov',
  version: 1,

  game({ moves, player }, tally) {
    const last = moves[moves.length - 1];
    if (!player || !last?.mate || last.color === player) return;
    // Castling is a king move too, so `to` is always the king's own square.
    const kingMoves = moves.filter((move) => move.color === player && move.piece === 'king');
    const home = player === 'white' ? 'e1' : 'e8';
    tally.count(kingMoves.length ? kingMoves[kingMoves.length - 1].to : home);
  },

  show(totals) {
    const squares = totals.entries();
    if (!squares.length) return null;
    return { kind: 'board', squares: Object.fromEntries(squares), unit: 'checkmate' };
  },

  examples: [
    // Fool's mate: the player was White and the king never moved.
    { moves: '1. f3 e5 2. g4 Qh4#', result: '0-1', player: 'white', counts: { e1: 1 } },
    // The player was Black. The king stepped to e7 and was mated there.
    { moves: '1. e4 e5 2. Qh5 Ke7 3. Qxe5#', result: '1-0', player: 'black', counts: { e7: 1 } },
    // The player gave the checkmate, so nothing counts.
    { moves: '1. f3 e5 2. g4 Qh4#', result: '0-1', player: 'black', counts: {} },
    // Nobody was checkmated.
    { moves: '1. e4 e5', result: '1/2-1/2', counts: {} },
  ],
});
