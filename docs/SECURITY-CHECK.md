# Security check

The goal is zero known security warnings in the packages this repo installs.

- `node scripts/security-check.cjs` lists the warnings in both lockfiles. It exits 1 if there are any and 2 if the audit itself did not work.
- `node scripts/security-check.cjs fix` moves to patched versions without leaving a package's major version.

[security-check.yml](../.github/workflows/security-check.yml) does both once a day, runs every test, and opens or updates one pull request from the
branch `security-update`. What it can't fix goes in one issue, which closes itself at zero. It never merges, and reports the same warnings once.

When a warning needs a person: remove the package if nothing uses it, upgrade the package that brings it in, or add an entry under `overrides` in
`package.json` with a test for what we use it for.

The script and its test are the same as in the chessis.fun repo. Change both together.
