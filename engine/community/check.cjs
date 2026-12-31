'use strict';
// Checks contributed analyses: the code only uses the kit, the hand-worked examples come out right,
// and every card can be drawn. Used by this repo's pull requests and again by the site before it deploys.
//
// The code rules catch accidents and obvious misuse. They are not a sandbox: a person reads every
// analysis before it is merged.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const GLOBALS = new Set(['Math', 'Number', 'String', 'Boolean', 'Array', 'Object', 'Map', 'Set', 'undefined', 'NaN', 'Infinity']);
const BANNED_PROPERTIES = new Set(['constructor', 'prototype', '__proto__', '__defineGetter__', '__defineSetter__',
  '__lookupGetter__', '__lookupSetter__', 'defineProperty', 'defineProperties', 'setPrototypeOf', 'getPrototypeOf',
  'getOwnPropertyDescriptor', 'getOwnPropertyDescriptors', 'random']);
const MAX_BYTES = 20000;

/** Problems in one file's code, each with its line. */
function codeProblems(file, source) {
  const problems = [];
  const id = path.basename(file, '.ts');
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*\.ts$/.test(path.basename(file))) problems.push('File names use lowercase words and hyphens, such as checkmate-squares.ts');
  if (Buffer.byteLength(source) > MAX_BYTES) problems.push(`File is over ${MAX_BYTES} bytes`);

  const name = '/analyses/' + id + '.ts';
  const tree = ts.createSourceFile(name, source, ts.ScriptTarget.ES2022, true);
  const options = { noLib: true, noResolve: true, target: ts.ScriptTarget.ES2022 };
  const host = {
    getSourceFile: f => (f === name ? tree : undefined), getDefaultLibFileName: () => 'lib.d.ts', writeFile() {},
    getCurrentDirectory: () => '/', getCanonicalFileName: f => f, useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n', fileExists: f => f === name, readFile: () => undefined,
  };
  const program = ts.createProgram([name], options, host);
  for (const d of program.getSyntacticDiagnostics(tree)) problems.push(ts.flattenDiagnosticMessageText(d.messageText, ' '));
  const checker = program.getTypeChecker();
  const say = (node, text) => problems.push(`Line ${tree.getLineAndCharacterOfPosition(node.getStart()).line + 1}: ${text}`);

  const visit = node => {
    if (ts.isTypeNode(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) return;
    if (ts.isImportDeclaration(node)) {
      if (node.moduleSpecifier.text !== '../kit') say(node, "only '../kit' can be imported");
      return;
    }
    if (ts.isExportDeclaration(node)) say(node, 'only the default export is allowed');
    if (node.kind === ts.SyntaxKind.ImportKeyword || ts.isMetaProperty(node)) say(node, 'import() and import.meta are not allowed');
    if (ts.isClassLike(node) || node.kind === ts.SyntaxKind.ThisKeyword) say(node, 'classes and `this` are not needed here');
    if (ts.isWhileStatement(node) || ts.isDoStatement(node)) say(node, 'use for...of or array methods, so every loop ends');
    if (ts.isForStatement(node) && !node.condition) say(node, 'a for loop needs an end condition');
    if (ts.isAwaitExpression(node) || ts.isYieldExpression(node) ||
        node.modifiers?.some(m => m.kind === ts.SyntaxKind.AsyncKeyword)) say(node, 'analyses run synchronously');
    if (ts.isVariableStatement(node) && node.parent === tree && !(node.declarationList.flags & ts.NodeFlags.Const))
      say(node, 'nothing may be kept between games: use const at the top level');
    if (ts.isIdentifier(node)) {
      const parent = node.parent;
      const isName = (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
        ((ts.isPropertyAssignment(parent) || ts.isMethodDeclaration(parent)) && parent.name === node) ||
        (ts.isBindingElement(parent) && parent.propertyName === node);
      if (BANNED_PROPERTIES.has(node.text)) say(node, `${node.text} is not allowed`);
      else if (!isName && !GLOBALS.has(node.text)) {
        const symbol = ts.isShorthandPropertyAssignment(parent) ? checker.getShorthandAssignmentValueSymbol(parent)
          : checker.getSymbolAtLocation(node);
        if (!symbol?.declarations?.some(d => d.getSourceFile() === tree)) say(node, `${node.text} is not available to an analysis`);
      }
    }
    if (ts.isStringLiteralLike(node) && BANNED_PROPERTIES.has(node.text)) say(node, `'${node.text}' is not allowed`);
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return problems;
}

/**
 * Checks every analysis in a folder.
 * `load(file)` returns the module, `kit` is the loaded kit, `replay(moves, metadata)` is the engine.
 */
function checkAll({ dir, load, kit, replay }) {
  const failures = [];
  const analyses = [];
  for (const file of fs.readdirSync(dir).sort()) {
    const fail = text => failures.push(`${file}: ${text}`);
    const full = path.join(dir, file);
    if (!fs.lstatSync(full).isFile() || !file.endsWith('.ts')) { fail('only .ts files belong here'); continue; }
    const problems = codeProblems(file, fs.readFileSync(full, 'utf8'));
    problems.forEach(fail);
    if (problems.length) continue; // Never run code that failed the rules.

    const analysis = load(full).default;
    const id = path.basename(file, '.ts');
    if (analysis?.id !== id) { fail(`id must be '${id}'`); continue; }
    const text = (key, max) => typeof analysis[key] === 'string' && analysis[key].trim() && analysis[key].length <= max
      || fail(`${key} must be 1 to ${max} characters`);
    text('title', 50);
    text('description', 160);
    if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(analysis.author ?? '')) fail('author must be a GitHub username');
    if (analysis.ideaBy !== undefined) text('ideaBy', 40);
    if (analysis.ideaLink !== undefined && !(analysis.ideaBy && typeof analysis.ideaLink === 'string' &&
      analysis.ideaLink.startsWith('https://') && kit.creditLink(analysis.ideaLink))) fail('ideaLink must be an https:// page, next to ideaBy');
    if (!Number.isSafeInteger(analysis.version) || analysis.version < 1) fail('version must be 1 or more');
    try { kit.validateExtras(analysis); } catch (error) { fail(error.message); continue; }
    const earned = new Set();
    if (!(analysis.examples?.length >= 2)) fail('give at least 2 examples, one of them a game that should count nothing or little');
    if (!analysis.examples?.some(e => Object.keys(e.counts).length || e.record !== undefined)) fail('at least one example must count something');

    const examples = (analysis.examples ?? []).map((example, i) => ({ example, i }));
    // Twice, the second time backwards: an analysis that remembers earlier games gives a different answer.
    [...examples, ...[...examples].reverse()].forEach(({ example, i }) => {
      try {
        const metadata = Object.entries({ Site: 'https://lichess.org/example', Result: example.result ?? '*',
          ...(example.player === null ? {} : { PlayerSide: example.player ?? 'white' }), ...example.headers })
          .map(([key, value]) => `[${key} "${value}"]`);
        const game = kit.toGame(replay(example.moves, metadata), metadata);
        let error;
        const run = kit.startRun([analysis], (_, e) => { error = e; });
        run.add(game);
        if (error) throw error;
        const saved = run.results()[id];
        const sorted = o => JSON.stringify(Object.entries(o).sort());
        if (sorted(saved.counts) !== sorted(example.counts))
          fail(`example ${i + 1} counted ${JSON.stringify(saved.counts)}, expected ${JSON.stringify(example.counts)}`);
        if (saved.record?.value !== example.record)
          fail(`example ${i + 1} record is ${saved.record?.value}, expected ${example.record}`);
        kit.cardFor(analysis, saved, 1);
        const awards = Object.keys(saved.awards ?? {}).sort();
        if (JSON.stringify(awards) !== JSON.stringify([...(example.trophies ?? [])].sort()))
          fail(`example ${i + 1} earned ${JSON.stringify(awards)}, expected ${JSON.stringify(example.trophies ?? [])}`);
        awards.forEach(trophy => earned.add(trophy));
        // The ranking must work for any number of games, and for a player with enough of them.
        kit.rankFor(analysis, saved, 1);
        kit.rankFor(analysis, saved, 1e6);
      } catch (error) {
        fail(`example ${i + 1} failed: ${error.message}`);
      }
    });
    for (const { id: trophy } of analysis.trophies ?? []) {
      if (!earned.has(trophy)) fail(`no example earns the trophy ${trophy}: show a game that does, and one that nearly does`);
    }
    analyses.push(analysis);
  }
  return { analyses, failures: [...new Set(failures)] };
}

module.exports = { codeProblems, checkAll };
