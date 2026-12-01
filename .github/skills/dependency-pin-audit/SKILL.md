---
name: dependency-pin-audit
description: >-
  Audits that every third-party reference is pinned — npm packages to exact versions with a committed
  package-lock.json and verified registry signatures, GitHub Actions to full commit SHAs, and
  Playwright container images to sha256 digests — and that Renovate manages updates. Use whenever
  dependencies, workflows or images change, before a release, or someone asks whether the supply chain
  is pinned. Not for generating the SBOM (sbom-generation), verifying pack integrity
  (release-signing-verify), or writing workflows (ci-workflow-authoring).
---

# Dependency pin audit

Pins are integrity controls: a reference that can move is a reference that can be swapped.

## Non-negotiables
- No floating semver ranges, no action tags without 40-char commit SHAs, no container tags without `@sha256:` digests.
- Pull requests touching T3 or T4 governance paths are never auto-merged.

## Inputs and outputs
- **In:** `package.json`, `package-lock.json`, `.github/workflows/*.yml`
- **Out:** a pin audit report

## Procedure
1. Run `node scripts/check-pins.mjs`.
2. Run `npm audit signatures`.
3. Fix each unpinned reference or let Renovate's pin PR update it.

## Verify
- both commands exit 0

## Evidence
Add to the evidence block: violations found and fixed. Hashes, ids and counts only — never secrets, tokens, personal data or raw untrusted text.

## Definition of Done
- Every third-party reference is immutable.
