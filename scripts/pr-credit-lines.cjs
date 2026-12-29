'use strict';
// Removes the credit lines Claude's cloud adds to pull request descriptions (Benny, 2026-12-29: "remove from all of them
// and all future ones"). The cloud adds its footer back on every save, so no instruction to an agent can keep it off.
// Usage: node scripts/pr-credit-lines.cjs [number]   With no number it reads the 100 most recently updated pull requests.
const { execFileSync } = require('node:child_process');

const SESSION = String.raw`https://claude\.ai/code/session_\w+`;
const LINES = [
  String.raw`_Requested by \*\*[^*\n]+\*\* · \[project thread\]\(https://claude\.ai/code/project/[^)\s]*\)_`,
  String.raw`(?:🤖 )?_?Generated (?:by|with) \[Claude Code\]\(https://claude\.(?:ai|com)/[^)\s]*\)_?`,
  String.raw`Claude Code \([^)\s]+\), \[session\]\(${SESSION}\)`,
  SESSION,
];
const CREDIT = new RegExp(`^(?:${LINES.join('|')})$`, 'u');

// Drops only whole lines that are a credit line, and the rule (---) drawn above a footer.
function strip(body) {
  const kept = [];
  let removed = false;
  for (const line of body.split(/\r?\n/)) {
    if (!CREDIT.test(line.trim())) { kept.push(line); continue; }
    removed = true;
    if (!/Generated (?:by|with)/.test(line)) continue;
    let end = kept.length;
    while (end && !kept[end - 1].trim()) end--;
    if (end && kept[end - 1].trim() === '---') kept.length = end - 1;
  }
  return removed ? kept.join('\n').trimEnd() : body;
}

function main(number) {
  const repo = process.env.GITHUB_REPOSITORY;
  const gh = (args, input) => execFileSync('gh', ['api', ...args], { input, encoding: 'utf8', maxBuffer: 1 << 26 });
  const pulls = number
    ? [JSON.parse(gh([`repos/${repo}/pulls/${number}`]))]
    : JSON.parse(gh([`repos/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=100`]));
  let changed = 0;
  for (const pull of pulls) {
    const body = strip(pull.body ?? '');
    if (body === (pull.body ?? '')) continue;
    gh(['-X', 'PATCH', `repos/${repo}/pulls/${pull.number}`, '--input', '-', '--silent'], JSON.stringify({ body }));
    console.log(`Removed credit lines from #${pull.number}`);
    changed++;
  }
  console.log(`${changed} of ${pulls.length} changed`);
}

module.exports = { strip };
if (require.main === module) main(process.argv[2]);
