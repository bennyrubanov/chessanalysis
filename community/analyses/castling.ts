import { defineAnalysis } from '../kit';

const OPPOSITE = '1. e4 e5 2. Nf3 Nc6 3. Bc4 d6 4. O-O Bg4 5. d3 Qd7 6. Nc3 O-O-O';

export default defineAnalysis({
  id: 'castling',
  title: 'Castling',
  description: 'Which way they castle.',
  author: 'bennyrubanov',
  version: 1,

  game({ moves, player, winner }, tally) {
    if (!player) return;
    const mine = moves.find((move) => move.color === player && move.castled)?.castled;
    const theirs = moves.find((move) => move.color !== player && move.castled)?.castled;
    tally.count(mine ?? 'none');
    if (mine && theirs && mine !== theirs && winner === player) tally.award('opposite-wings');
  },

  show(totals) {
    const [king, queen, none] = ['king', 'queen', 'none'].map((side) => totals.get(side));
    if (!king && !queen && !none) return null;
    return { kind: 'bars', bars: [{ label: 'Kingside', value: king }, { label: 'Queenside', value: queen }, { label: 'Never', value: none }] };
  },

  rank: {
    label: '% of games castled queenside',
    value(totals) {
      const games = totals.get('king') + totals.get('queen') + totals.get('none');
      return games ? Math.round((1000 * totals.get('queen')) / games) / 10 : null;
    },
  },

  trophies: [
    { id: 'opposite-wings', name: 'Opposite wings', how: 'Castle on the other side from your opponent and win', piece: 'k' },
  ],

  examples: [
    // White castled kingside on move 4, Black queenside on move 6, and White won.
    { moves: OPPOSITE, result: '1-0', player: 'white', counts: { king: 1 }, trophies: ['opposite-wings'] },
    // The same game from Black's side, who castled queenside and lost: counted, no trophy.
    { moves: OPPOSITE, result: '1-0', player: 'black', counts: { queen: 1 } },
    // Black castled queenside and won.
    { moves: OPPOSITE, result: '0-1', player: 'black', counts: { queen: 1 }, trophies: ['opposite-wings'] },
    // Both castled kingside, so a win earns nothing.
    { moves: '1. e4 e5 2. Nf3 Nf6 3. Bc4 Bc5 4. O-O O-O', result: '1-0', player: 'white', counts: { king: 1 } },
    // Nobody castled.
    { moves: '1. e4 e5', result: '1/2-1/2', counts: { none: 1 } },
    // The player's side isn't known, so nothing counts.
    { moves: OPPOSITE, result: '1-0', player: null, counts: {} },
  ],
});
