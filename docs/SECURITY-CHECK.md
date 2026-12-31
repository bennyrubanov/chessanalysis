# Security check

The goal is zero known security warnings in the packages this repo installs.

- `node scripts/security-check.cjs` lists the warnings in both lockfiles. It exits 1 if there are any and 2 if the audit itself did not work.
- `node scripts/security-check.cjs fix` moves to patched versions without leaving a package's major version.

[security-check.yml](../.github/workflows/security-check.yml) does both once a day, runs every test, and opens or updates one pull request from the
branch `security-update`. What it can't fix goes in one issue, which closes itself at zero. It reports the same warnings once.

It merges a fix itself unless it looks risky, and then the pull request waits for the owner and says why: a check failed, a package moves to a new
major version, a package the code uses directly moves by more than a patch, a package is new or comes from anywhere but npm, a version is less than
3 days old, or `package.json` changes in any way besides its overrides.

When a warning needs a person: remove the package if nothing uses it, upgrade the package that brings it in, or add an entry under `overrides` in
`package.json` with a test for what we use it for.

The script and its test are the same as in the chessis.fun repo. Change both together.
