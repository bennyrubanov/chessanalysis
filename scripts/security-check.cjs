'use strict';
// Security warnings (known problems in the packages we install) in every lockfile of this repo. The goal is zero.
// chessis.fun and chessanalysis carry the same copy. How it works: docs/SECURITY-CHECK.md.
//   node scripts/security-check.cjs                 list the warnings; exit 1 if there are any, 2 if it can't tell
//   node scripts/security-check.cjs fix             move to patched versions within the same major version, then list
//   node scripts/security-check.cjs plan <dir>      (daily job) audit, and print `fix`, `close` or `nothing`
//   node scripts/security-check.cjs text <dir> <failed checks>    (daily job) write the pull request and issue texts
//   node scripts/security-check.cjs publish <dir>   (daily job) open or update them
const { execFileSync, spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const BRANCH = 'security-update';
const LEVELS = ['critical', 'high', 'moderate', 'low', 'info'];
const FILES = ['package.json', 'pnpm-lock.yaml', 'package-lock.json'];

/** The folders with a lockfile, and the tool that wrote it. */
function lockfiles() {
  return execFileSync('git', ['ls-files', '*pnpm-lock.yaml', '*package-lock.json'], { encoding: 'utf8' }).split('\n').filter(Boolean)
    .map(file => ({ folder: path.dirname(file), tool: file.endsWith('pnpm-lock.yaml') ? 'pnpm' : 'npm' }));
}

/** The versions each advisory was fixed in, as [major, minor, patch], lowest first. */
function patchedVersions(range) {
  return [...String(range ?? '').matchAll(/>=?\s*(\d+)\.(\d+)\.(\d+)/g)].map(match => match.slice(1).map(Number)).sort(compare);
}
function compare(a, b) { return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; }
const parts = version => String(version).split(/[-+]/)[0].split('.').map(Number);
/** What ^ keeps still: the first number, or the second one below 1.0. */
const line = ([major, minor, patch]) => (major ? `${major}` : minor ? `0.${minor}` : `0.0.${patch}`);

/** One entry per advisory and installed version. */
function readPnpm(report, folder) {
  return Object.values(report.advisories).flatMap(advisory => advisory.findings.map(finding => ({
    folder, name: advisory.module_name, version: finding.version, severity: advisory.severity, title: advisory.title,
    url: advisory.url, fixed: advisory.patched_versions, via: (finding.paths[0] ?? '').split('>').slice(1).join(' > '),
  })));
}
function readNpm(report, lock, folder) {
  return Object.values(report.vulnerabilities).flatMap(entry => entry.via.filter(via => typeof via === 'object').map(via => ({
    folder, name: entry.name, version: lock.packages[entry.nodes[0]]?.version ?? '', severity: via.severity, title: via.title,
    url: via.url, fixed: null, via: entry.nodes[0].replace(/^node_modules\//, '').split('/node_modules/').join(' > '),
  })));
}

function audit() {
  return lockfiles().flatMap(({ folder, tool }) => {
    // Both exit with an error when they find warnings, so only the report says whether the audit worked.
    const result = spawnSync(tool, ['audit', '--json'], { cwd: folder, encoding: 'utf8', maxBuffer: 1 << 28 });
    let report;
    try { report = JSON.parse(result.stdout); } catch { /* reported below */ }
    if (!(tool === 'pnpm' ? report?.advisories : report?.vulnerabilities)) {
      throw new Error(`The audit of ${folder} did not work, so this is not a zero: ${(result.stdout + result.stderr).slice(0, 500)}`);
    }
    return tool === 'pnpm' ? readPnpm(report, folder)
      : readNpm(report, JSON.parse(fs.readFileSync(path.join(folder, 'package-lock.json'), 'utf8')), folder);
  }).sort((a, b) => LEVELS.indexOf(a.severity) - LEVELS.indexOf(b.severity) || a.name.localeCompare(b.name));
}

/** pnpm overrides that lift each package to its patched version without leaving its major version. */
function overridesFor(warnings, current = {}) {
  const found = {};
  for (const { name, version, fixed } of warnings) {
    const installed = parts(version);
    const target = patchedVersions(fixed).find(patched => line(patched) === line(installed) && compare(patched, installed) > 0);
    if (!target) continue;
    const key = `${name}@${line(installed)}`;
    if (!found[key] || compare(target, found[key]) > 0) found[key] = target;
  }
  const next = { ...current };
  for (const [key, target] of Object.entries(found)) {
    // An override written for the whole package already covers this line.
    const name = key.slice(0, key.lastIndexOf('@'));
    const place = Object.hasOwn(next, key) ? key : Object.hasOwn(next, name) && line(patchedOf(next[name])) === line(target) ? name : key;
    if (!next[place] || compare(target, patchedOf(next[place])) > 0) next[place] = `^${target.join('.')}`;
  }
  return Object.fromEntries(Object.entries(next).sort(([a], [b]) => (a < b ? -1 : 1)));
}
const patchedOf = range => parts(String(range).replace(/^[^\d]*/, ''));

function fix() {
  const options = { encoding: 'utf8', maxBuffer: 1 << 28 };
  for (const { folder, tool } of lockfiles()) {
    if (tool === 'npm') { spawnSync('npm', ['audit', 'fix', '--package-lock-only', '--ignore-scripts'], { ...options, cwd: folder }); continue; }
    const own = () => audit().filter(warning => warning.folder === folder);
    const names = [...new Set(own().map(warning => warning.name))];
    if (!names.length) continue;
    execFileSync('pnpm', ['update', '--config.ignore-scripts=true', '--lockfile-only', '--no-save', '--depth', 'Infinity', ...names], { ...options, cwd: folder });
    const left = own();
    if (!left.length) continue;
    const file = path.join(folder, 'package.json');
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
    const overrides = overridesFor(left, manifest.pnpm?.overrides);
    if (!Object.keys(overrides).length) continue;
    manifest.pnpm = { ...manifest.pnpm, overrides };
    fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
    execFileSync('pnpm', ['install', '--config.ignore-scripts=true', '--lockfile-only', '--no-frozen-lockfile'], { ...options, cwd: folder });
  }
}

/** The same warnings always give the same mark, so the job can tell whether it has already reported them. */
const markOf = warnings => `<!-- warnings:${createHash('sha256')
  .update(JSON.stringify(warnings.map(w => [w.folder, w.name, w.version, w.url]).sort())).digest('hex').slice(0, 16)} -->`;

const clean = value => String(value ?? '').replace(/[|`<>@\r\n[\]]/g, ' ').slice(0, 120).trim();
const count = list => LEVELS.map(level => [list.filter(warning => warning.severity === level).length, level]).filter(([n]) => n).map(([n, level]) => `${n} ${level}`).join(', ');
function table(warnings) {
  const rows = warnings.slice(0, 60).map(w => `| ${clean(w.severity)} | ${clean(w.name)} ${clean(w.version)} | ${clean(w.folder === '.' ? 'main' : w.folder)} | ${
    /^https:\/\/github\.com\/advisories\/[\w-]+$/.test(w.url) ? `[${clean(w.title)}](${w.url})` : clean(w.title)} | ${clean(w.via)} |`);
  return ['| Level | Package | Where | Problem | Brought in by |', '| --- | --- | --- | --- | --- |', ...rows,
    ...(warnings.length > 60 ? ['', `${warnings.length - 60} more are not listed.`] : [])].join('\n');
}
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function texts(before, after, failed) {
  const gone = before.filter(warning => !after.some(left => left.url === warning.url && left.name === warning.name && left.version === warning.version && left.folder === warning.folder));
  const mark = markOf(before);
  const pull = !gone.length ? null : {
    title: `Fix ${plural(gone.length, 'security warning')}`,
    body: [mark, `Moves to patched versions of ${plural(new Set(gone.map(w => w.name)).size, 'package')}. ${after.length ? `${after.length} still need a person.` : 'No warnings are left.'}`, '',
      failed.length ? `**Failed: ${failed.join(', ')}.** Do not merge until fixed.` : 'Every check passes.', '', table(gone)].join('\n'),
  };
  const issue = !after.length && !failed.length ? null : {
    title: 'Security warnings that need a person',
    body: [mark, after.length ? `${plural(after.length, 'warning')} (${count(after)}) without a fix inside the same major version.` : '',
      failed.length ? `The automatic fix failed: ${failed.join(', ')}. See the pull request from \`${BRANCH}\`.` : '', '',
      after.length ? table(after) : '', '', 'What to do: `docs/SECURITY-CHECK.md`. This issue closes itself at zero.'].join('\n'),
  };
  return { pull, issue };
}

const gh = (args, input) => execFileSync('gh', ['api', ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
const repo = () => process.env.GITHUB_REPOSITORY;
const openPull = () => JSON.parse(gh([`repos/${repo()}/pulls?state=open&head=${repo().split('/')[0]}:${BRANCH}`]))[0];
// Only the job's own issue: anyone can open an issue with the same words in a public repo.
const openIssue = () => JSON.parse(gh([`repos/${repo()}/issues?state=open&creator=${encodeURIComponent('github-actions[bot]')}&per_page=100`]))
  .find(issue => !issue.pull_request && issue.body?.includes('<!-- warnings:'));

/** What today's audit calls for. Warnings already reported in an open pull request or issue are left alone. */
function decide(warnings, pull, issue) {
  const mark = markOf(warnings);
  if (!warnings.length) return issue || pull ? 'close' : 'nothing';
  return [pull, issue].some(open => open?.body?.includes(mark)) ? 'nothing' : 'fix';
}

function publish(folder) {
  const read = name => (fs.existsSync(path.join(folder, name)) ? JSON.parse(fs.readFileSync(path.join(folder, name), 'utf8')) : null);
  const { pull, issue } = read('texts.json') ?? {};
  const send = (method, address, body) => JSON.parse(gh(['-X', method, `repos/${repo()}/${address}`, '--input', '-'], JSON.stringify(body)));
  let problem = issue;
  if (pull) {
    const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
    for (const { file, text } of read('files.json')) {
      if (!FILES.includes(path.basename(file)) || path.isAbsolute(file) || file.split('/').includes('..')) throw new Error(`Unexpected file ${file}`);
      fs.writeFileSync(file, text);
    }
    git('config', 'user.name', 'github-actions'); git('config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com');
    git('switch', '-c', BRANCH); git('commit', '-am', pull.title); git('push', '--force', 'origin', BRANCH);
    const open = openPull();
    try {
      const { number } = open ? send('PATCH', `pulls/${open.number}`, pull) : send('POST', 'pulls', { ...pull, head: BRANCH, base: 'main' });
      console.log(`Pull request #${number}`);
    } catch (error) {
      // The repository may not let Actions open pull requests. The fix is on the branch, so say so in the issue.
      problem = { title: 'Security warnings that need a person', body: `${pull.body}\n\nThe fix is ready on the branch \`${BRANCH}\`, but this job could not open its pull request.\n\n${issue?.body ?? ''}` };
      console.log(String(error.stderr ?? error).slice(0, 300));
    }
  } else if (!issue) {
    const open = openPull();
    if (open) send('PATCH', `pulls/${open.number}`, { state: 'closed' });
  }
  const open = openIssue();
  if (problem) {
    const { number } = open ? send('PATCH', `issues/${open.number}`, problem) : send('POST', 'issues', { ...problem, labels: ['from-inbox'] });
    console.log(`Issue #${number}`);
  } else if (open) {
    send('PATCH', `issues/${open.number}`, { state: 'closed' });
    console.log(`Closed issue #${open.number}`);
  }
}

function main([command, folder, failedText = '']) {
  const save = (name, value) => fs.writeFileSync(path.join(folder, name), JSON.stringify(value));
  if (command === 'publish') return publish(folder);
  if (command === 'text') {
    const before = JSON.parse(fs.readFileSync(path.join(folder, 'before.json'), 'utf8'));
    save('texts.json', texts(before, audit(), failedText.split(',').filter(Boolean)));
    const changed = execFileSync('git', ['diff', '--name-only'], { encoding: 'utf8' }).split('\n').filter(file => FILES.includes(path.basename(file)));
    save('files.json', changed.map(file => ({ file, text: fs.readFileSync(file, 'utf8') })));
    return;
  }
  if (command === 'fix') fix();
  const warnings = audit();
  if (command === 'plan') {
    save('before.json', warnings);
    console.log(decide(warnings, openPull(), openIssue()));
    return;
  }
  for (const w of warnings) console.log(`${w.severity.padEnd(9)}${w.name} ${w.version}${w.folder === '.' ? '' : ` in ${w.folder}`}: ${w.title}\n         ${w.via}${w.fixed ? `, fixed in ${w.fixed}` : ''}`);
  console.log(warnings.length ? `${plural(warnings.length, 'security warning')}: ${count(warnings)}` : '0 security warnings');
  if (warnings.length) process.exitCode = 1;
}

module.exports = { compare, decide, markOf, overridesFor, patchedVersions, readNpm, readPnpm, texts };
if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exit(2); }
}
