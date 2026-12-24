import { readFileSync } from 'fs';
import { Chess } from '../engine/chess';

const replay = (moves: string) => new Chess().historyGeneratorArr(moves);

describe('shared engine', () => {
  it('imports nothing, so it runs in a browser', () => {
    const source = readFileSync('engine/chess.ts', 'utf8');
    expect(source).not.toMatch(/^\s*(import|export .* from)\b|\brequire\(|\bprocess\.|\bBuffer\b/m);
  });

  it('keeps the recorded queen a queen when its promotion is undone', () => {
    const chess = new Chess() as any;
    chess.load('8/P6k/8/8/8/8/8/K7 w - - 0 1');
    const promotion = chess._moves().find((move: any) => move.promotion === 'q');
    chess._makeMove(promotion);
    const recorded = chess.get('a8');
    chess._undoMove();
    expect(recorded.type).toBe('q');
    expect(chess.get('a7').type).toBe('p');
  });

  it('keeps the captured pawn itself when an en passant capture is only tried', () => {
    const chess = new Chess() as any;
    chess.historyGeneratorArr('e4 a6 e5 d5');
    expect(chess.get('d5').uas).toBe('pd');
    chess.fen();
    expect(chess.get('d5').uas).toBe('pd');
  });

  it('accepts line breaks between moves', () => {
    expect(replay('1. e4 e5 2. Nf3\nNc6')).toHaveLength(4);
  });

  it('recognises a position reached three times, and not twice', () => {
    const chess = new Chess() as any;
    const cycle = 'Nf3 Nf6 Ng1 Ng8 ';
    chess.historyGeneratorArr(cycle);
    expect(chess.finalDrawCondition()).toBeNull();
    chess.historyGeneratorArr(cycle.repeat(2));
    expect(chess.finalDrawCondition()).toBe('threefold repetition');
  });
});
