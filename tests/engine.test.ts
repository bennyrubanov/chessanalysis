import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { Chess } from '../engine/chess';

const replay = (moves: string) => new Chess().historyGeneratorArr(moves);

describe('shared engine', () => {
  it('imports only its own files, so it runs in a browser', () => {
    const files = (readdirSync('engine', { recursive: true } as any) as any as string[]).filter((file) => file.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(10);
    for (const file of files) {
      const source = readFileSync(join('engine', file), 'utf8');
      const imports = [...source.matchAll(/\bfrom ['"]([^'"]+)['"]|\bimport\(['"]([^'"]+)/g)].map((m) => m[1] ?? m[2]);
      for (const name of imports) {
        const target = join('engine', file, '..', name);
        expect([file, name, name.startsWith('.') && target.startsWith('engine')]).toEqual([file, name, true]);
      }
      expect([file, /\brequire\(|\bprocess\.|\bBuffer\b/.test(source)]).toEqual([file, false]);
    }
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
