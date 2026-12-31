'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { decide, markOf, overridesFor, patchedVersions, readNpm, readPnpm, texts } = require('./security-check.cjs');

const warning = (more = {}) => ({
  folder: '.', name: 'uuid', version: '9.0.1', severity: 'moderate', title: 'Missing check', url: 'https://github.com/advisories/GHSA-aaaa-bbbb-cccc', fixed: '>=11.1.1', via: 'a > uuid', ...more });

test('reads what pnpm and npm report', () => {
  const pnpm = { advisories: { 1: { module_name: 'uuid', severity: 'moderate', title: 'Missing check', url: warning().url, patched_versions: '>=11.1.1',
    findings: [{ version: '9.0.1', paths: ['.>a>uuid', '.>b>uuid'] }] } } };
  assert.deepEqual(readPnpm(pnpm, '.'), [warning()]);
  const npm = { vulnerabilities: {
    uuid: { name: 'uuid', via: [{ severity: 'moderate', title: 'Missing check', url: warning().url }], nodes: ['node_modules/a/node_modules/uuid'] },
    a: { name: 'a', via: ['uuid'], nodes: ['node_modules/a'] } } };
  assert.deepEqual(readNpm(npm, { packages: { 'node_modules/a/node_modules/uuid': { version: '9.0.1' } } }, 'functions'),
    [warning({ folder: 'functions', fixed: null })]);
});

test('finds every patched version in a range', () => {
  assert.deepEqual(patchedVersions('>=4.0.4 || >=3.5.1 <4.0.0'), [[3, 5, 1], [4, 0, 4]]);
  assert.deepEqual(patchedVersions('<0.0.0'), []);
  assert.deepEqual(patchedVersions(null), []);
});

test('lifts a package only inside its own major version, to the highest patch any warning asks for', () => {
  assert.deepEqual(overridesFor([
    warning({ name: 'diff', version: '4.0.2', fixed: '>=3.5.1 <4.0.0 || >=4.0.4' }),
    warning({ name: 'postcss', version: '8.4.31', fixed: '>=8.5.10' }),
    warning({ name: 'postcss', version: '8.4.49', fixed: '>=8.5.18' }),
    warning({ name: 'tiny', version: '0.16.7', fixed: '>=0.16.8' }),
    warning(), // 9 to 11: a person decides
    warning({ name: 'young', version: '0.16.7', fixed: '>=0.17.0' }), // below 1.0 a second number can break things too
  ]), { 'diff@4': '^4.0.4', 'postcss@8': '^8.5.18', 'tiny@0.16': '^0.16.8' });
});

test('raises an override that is already there and never lowers one', () => {
  const current = { 'postcss@8': '^8.5.35', sucrase: '^3.35.1', other: '^1.0.0' };
  assert.deepEqual(overridesFor([
    warning({ name: 'postcss', version: '8.5.10', fixed: '>=8.5.18' }),
    warning({ name: 'sucrase', version: '3.35.1', fixed: '>=3.35.2' }),
  ], current), { other: '^1.0.0', 'postcss@8': '^8.5.35', sucrase: '^3.35.2' });
});

test('acts once on the same warnings, and closes what it opened at zero', () => {
  const warnings = [warning(), warning({ name: 'diff' })];
  const mark = { body: `${markOf([...warnings].reverse())}\ntext` };
  assert.equal(decide(warnings), 'fix');
  assert.equal(decide(warnings, mark), 'nothing');
  assert.equal(decide(warnings, undefined, mark), 'nothing');
  assert.equal(decide([...warnings, warning({ name: 'new' })], mark), 'fix');
  assert.equal(decide([], undefined, mark), 'close');
  assert.equal(decide([]), 'nothing');
});

test('says what was fixed, what is left and what failed', () => {
  const left = warning({ name: 'stuck' });
  const both = texts([warning(), left], [left], ['tests']);
  assert.equal(both.pull.title, 'Fix 1 security warning');
  assert.match(both.pull.body, /Failed: tests/);
  assert.doesNotMatch(both.pull.body, /stuck/);
  assert.match(both.issue.body, /1 warning \(1 moderate\)/);
  assert.match(both.issue.body, /stuck/);
  const done = texts([warning()], [], []);
  assert.match(done.pull.body, /Every check passes/);
  assert.equal(done.issue, null);
  assert.equal(texts([left], [left], []).pull, null);
});

test("another project's words cannot add links or mentions to our texts", () => {
  const { issue } = texts([], [warning({ title: '@bennyrubanov [x](https://bad.test) <img>|', url: 'https://bad.test/' })], []);
  assert.doesNotMatch(issue.body, /@benny|\]\(https:\/\/bad|<img|https:\/\/bad\.test\/\)/);
});

