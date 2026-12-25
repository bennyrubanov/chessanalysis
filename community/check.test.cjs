'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
process.env.TS_NODE_COMPILER_OPTIONS = JSON.stringify({ module: 'commonjs' });
require('ts-node/register/transpile-only');
const { Chess } = require('../engine/chess');
const kit = require('./kit');
const { sampleGames, chesscomGames, lichessGames } = require('../engine/community/games.cjs');
const { commentFor } = require('./comment.cjs');
const { codeProblems, checkAll } = require('../engine/community/check.cjs');

const chess = new Chess();
const replay = moves => chess.historyGeneratorArr(moves);
const play = (moves, headers = {}) => kit.toGame(replay(moves), Object.entries(headers).map(([k, v]) => `[${k} "${v}"]`));
const analysis = (game, extra = {}) => ({ id: 'sample', title: 'T', description: 'D', author: 'a', version: 1,
  game, show: () => null, examples: [], ...extra });
const batch = (analyses, games, errors = []) => {
  const run = kit.startRun(analyses, id => errors.push(id));
  games.forEach(g => run.add(g));
  return run.results();
};

test('an analysis cannot reach outside the kit', () => {
  for (const code of [
    "import fs from 'fs';", "const x = require('fs');", 'process.env.SECRET;', "fetch('https://example.com');",
    'globalThis.x;', "eval('1');", "new Function('1');", '[].constructor;', "[]['constructor'];", "const { constructor: c } = [];",
    'Math.random();', 'Date.now();', 'let seen = 0;', 'while (true) {}', 'for (;;) {}', "import('fs');", 'class A {}',
    'const f = async () => {};', "console.log('x');", "export * from 'fs';", 'const x = { fetch };',
  ]) assert.ok(codeProblems('a.ts', code).length, code);
});

test('ordinary analysis code is accepted', () => {
  assert.deepEqual(codeProblems('a-b.ts', `
    import { defineAnalysis, type Move } from '../kit';
    const LABELS: Record<string, string> = { pawn: 'Pawns' };
    const isPawn = (move: Move) => move.piece === 'pawn';
    export default defineAnalysis({ id: 'a-b', title: LABELS.pawn, game({ moves, headers: { Site: link } }, tally) {
      for (const [i, move] of moves.entries()) if (isPawn(move)) tally.count(move.to, Math.min(i, 1));
      for (let n = 0; n < 3; n++) tally.record(n);
    } });`), []);
});

test('games show castling, captures, promotion identity, check and mate', () => {
  const castle = play('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O', { Result: '1-0', TimeControl: '180+2' });
  assert.equal(castle.winner, 'white');
  assert.equal(castle.headers.TimeControl, '180+2');
  assert.deepEqual([castle.moves[6].castled, castle.moves[6].piece, castle.moves[6].to], ['king', 'king', 'g1']);
  const ep = play('1. e4 a6 2. e5 d5 3. exd6').moves[4];
  assert.deepEqual([ep.enPassant, ep.captured, ep.capturedId, ep.pieceId], [true, 'pawn', 'pd', 'PE']);
  const promo = play('1. a4 b5 2. axb5 a6 3. bxa6 Bb7 4. axb7 Nc6 5. bxa8=Q Nb8 6. Qxb8').moves;
  assert.equal(promo[8].promotedTo, 'queen');
  assert.deepEqual([promo[10].piece, promo[10].pieceId, promo[10].captured], ['queen', 'PA', 'knight']);
  const mate = play('1. f3 e5 2. g4 Qh4#').moves[3];
  assert.deepEqual([mate.mate, mate.check], [true, false]);
  assert.throws(() => { 'use strict'; castle.moves[0].to = 'a1'; }, TypeError);
});

test('batches add up to the same totals as one run, and records keep the best game', () => {
  const a = analysis((g, t) => { t.count('plies', g.moves.length); t.record(g.moves.length); });
  const games = ['1. e4', '1. e4 e5 2. Nf3', '1. d4 d5'].map((m, i) => play(m, { Site: 'g' + i }));
  const whole = batch([a], games);
  assert.deepEqual(whole.sample, { version: 1, counts: { plies: 6 }, record: { value: 3, link: 'g1' } });
  assert.deepEqual(kit.mergeRuns([batch([a], games.slice(0, 1)), batch([a], games.slice(1))]), whole);
});

test('a batch without the analysis, or on another version, gives no total', () => {
  const run = v => ({ sample: { version: v, counts: { x: 1 } } });
  assert.deepEqual(kit.mergeRuns([run(1), undefined]), {});
  assert.deepEqual(kit.mergeRuns([run(1), run(2)]), {});
  assert.deepEqual(kit.mergeRuns([]), {});
  assert.equal(kit.cardFor(analysis(() => {}, { version: 2 }), run(1).sample, 1), null);
});

test('a failing analysis is dropped and the others keep counting', () => {
  const errors = [];
  const good = analysis((g, t) => t.count('games'), { id: 'good' });
  const bad = [
    analysis(() => { throw new Error('x'); }, { id: 'throws' }),
    analysis((g, t) => t.count('__proto__'), { id: 'key' }),
    analysis((g, t) => t.count('n', 0.5), { id: 'fraction' }),
    analysis((g, t) => { for (let i = 0; i <= kit.MAX_KEYS; i++) t.count('k' + i); }, { id: 'keys' }),
  ];
  assert.deepEqual(batch([...bad, good], [play('1. e4'), play('1. d4')], errors), { good: { version: 1, counts: { games: 2 } } });
  assert.deepEqual(errors, ['throws', 'key', 'fraction', 'keys']);
});

test('wrong examples and memory between games are reported', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'community-'));
  const check = (body, examples) => {
    fs.writeFileSync(path.join(dir, 'x.ts'), `export default { id: 'x', title: 'T', description: 'D', author: 'a', version: 1,
      ${body}, show() { return null; }, examples: ${examples} };`);
    delete require.cache[path.join(dir, 'x.ts')];
    return checkAll({ dir, load: require, kit, replay }).failures.join('\n');
  };
  const two = "[{ moves: '1. e4', counts: { a: 1 } }, { moves: '1. d4 d5', counts: { a: 1 } }]";
  assert.equal(check("game(g, t) { t.count('a'); }", two), '');
  assert.equal(check("ideaBy: 'Ann', ideaLink: 'https://lichess.org/@/ann', game(g, t) { t.count('a'); }", two), '');
  for (const bad of ["ideaLink: 'https://a.com'", "ideaBy: 'Ann', ideaLink: 'a.com'", "ideaBy: 'Ann', ideaLink: 'javascript:alert(1)'", "ideaBy: 'Ann', ideaLink: 5"])
    assert.match(check(`${bad}, game(g, t) { t.count('a'); }`, two), /ideaLink must be/);
  assert.match(check("game(g, t) { t.count('a', g.moves.length); }", two), /example 2 counted {"a":2}, expected {"a":1}/);
  fs.writeFileSync(path.join(dir, 'x.ts'), `const seen = []; export default { id: 'x', title: 'T', description: 'D', author: 'a', version: 1,
    game(g, t) { seen.push(1); t.count('a', seen.length); }, show() { return null; },
    examples: [{ moves: '1. e4', counts: { a: 1 } }, { moves: '1. d4', counts: { a: 2 } }] };`);
  delete require.cache[path.join(dir, 'x.ts')];
  assert.match(checkAll({ dir, load: require, kit, replay }).failures.join('\n'), /counted/);
  fs.rmSync(dir, { recursive: true });
});

test("a game knows which side the page's player had", () => {
  const pgn = '[Event "x"]\n[White "Ann"]\n[Black "bob"]\n[Result "1-0"]\n\n1. e4 1-0';
  const side = text => kit.toGame([], text.split('\n')).player;
  assert.equal(side(kit.markPlayer(pgn, 'ANN')), 'white');
  assert.equal(side(kit.markPlayer(pgn, 'Bob')), 'black');
  assert.equal(side(kit.markPlayer(pgn, 'someone')), null);
  assert.equal(side(kit.markPlayer(pgn.replace('bob', 'ann'), 'ann')), null, 'both sides');
  assert.equal(side(pgn), null);
  const windows = kit.markPlayer(pgn.replace(/\n/g, '\r\n'), 'bob');
  assert.equal(kit.playerSide(windows.split(/\r?\n/)), 'black');
  assert.equal(kit.markPlayer(kit.markPlayer(pgn, 'ann'), 'bob'), kit.markPlayer(pgn, 'bob'), 'marking again replaces the side');
  assert.deepEqual(sampleGames(pgn + '\n\n' + pgn).map(side), ['white', 'black']);
});

test('own games are downloaded from both sites, without variants', async t => {
  const game = (extra = '') => `[Event "Live"]\n[Site "Chess.com"]\n[White "me"]\n[Black "you"]\n${extra}\n1. e4 {[%clk 0:01]} 1... e5 1-0`;
  const asked = [];
  t.mock.method(globalThis, 'fetch', async url => {
    asked.push(url);
    if (url.endsWith('/archives')) return Response.json({ archives: ['https://api.chess.com/m1', 'https://api.chess.com/m2'] });
    if (url.startsWith('https://api.chess.com/')) return Response.json({ games: [
      { rules: 'chess', url: url + '/g', pgn: game() }, { rules: 'chess960', pgn: game() }, { rules: 'chess' }] });
    if (url.includes('/nobody')) return new Response('', { status: 404 });
    return new Response([game('[Variant "Standard"]\n'), game('[Variant "Atomic"]\n'), game('[FEN "x"]\n')].join('\n\n\n'));
  });
  assert.deepEqual((await chesscomGames('Me')).map(g => /Site "(.*)"/.exec(g)[1]), ['https://api.chess.com/m2/g', 'https://api.chess.com/m1/g']);
  assert.equal(asked[0], 'https://api.chess.com/pub/player/me/games/archives');
  assert.equal((await lichessGames('me')).length, 1);
  await assert.rejects(lichessGames('nobody'), /No account/);
});

test('the comment shows changed cards only and never repeats raw text', () => {
  const card = { kind: 'bars', bars: [{ label: '](http://x) @team <b>', value: 1 }] };
  const entry = { id: 'mine', title: 'A ![x](y) @org', description: 'D', author: 'me', card };
  const body = commentFor(JSON.stringify([entry, { ...entry, id: 'other', title: 'Other' }]), ['mine']);
  assert.doesNotMatch(body.replace(/\(https:\/\/www\.chessis\.fun\S+\)/, ''), /@|\]\(|<b>|Other/);
  const url = /\((https:\/\/www\.chessis\.fun\/api\/community\/preview\?card=[\w-]+)\)/.exec(body)[1];
  assert.deepEqual(JSON.parse(Buffer.from(new URL(url).searchParams.get('card'), 'base64url')), { title: entry.title, author: 'me', card });
  assert.equal(commentFor(JSON.stringify([entry]), []), null);
  assert.throws(() => commentFor(JSON.stringify([{ ...entry, card: { kind: 'html' } }]), ['mine']));
  assert.throws(() => commentFor(JSON.stringify([{ ...entry, title: 'x'.repeat(51) }]), ['mine']));
});
