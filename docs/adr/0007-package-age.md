# 0007 — Delay registry packages for seven days

Status: accepted; remediation verified at 91b8ba3 (all nine gates, 21 E2E tests, clean frozen install, completion check).

## Context

This workspace uses pnpm 10.28.0 and commits its lockfile. A frozen install reuses locked
versions; adding a resolver policy alone does not establish the age of the existing lockfile.
The initial audit on 2026-11-20 found 91 registry versions younger than seven days.

## Decision

Set `minimumReleaseAge: 10080` in `pnpm-workspace.yaml`. Audit all registry versions in the
lockfile using `pnpm audit:age`, including optional and transitive packages. Fail on missing
publication dates or registry failures; retain timestamped evidence in
`.qualitygate/package-age.json`. Local workspace packages and the vendored file tarball are
not registry releases. No exclusions are configured.

Choose mature compatible versions while preserving Expo SDK 58's bundled native constraints,
identical React/React DOM versions, and the lightningcss 1.30.1 override. Record actual
old/new versions and dates with remediation. Verify a fresh frozen install and full gate.

## Consequences and rollback

New fixes may wait seven days. Dependency remediation is not complete until the audit and
full checks pass. Revert the remediation commit to restore prior manifests and lockfile if a
compatibility regression appears; that restores the previous age-policy violations too,
which must remain reported. Do not add exemptions merely to obtain a green install.

## Remediation

The approved remediation pins mature direct dependencies, disables automatic peer installation,
and explicitly supplies required SDK/build/linter peers. Expo remains SDK 58.0.25; React and
React DOM share 19.3.0; lightningcss remains 1.30.1. No additional transitive overrides or
minimum-age exclusions remain. `pnpm gate` now runs the age audit and
`pnpm check:compatibility` as mandatory gates. The latter validates the SDK bundle and singleton
React/Expo/CSS versions. Full old/new versions and publication dates are recorded in
[the remediation ledger](../../.tasks/package-age-downgrades.md).
