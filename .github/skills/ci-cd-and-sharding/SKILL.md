---
name: ci-cd-and-sharding
description: >-
  Configures hardened CI/CD pipelines (GitHub Actions / Azure Pipelines), digest-pinned Playwright
  containers, browser-by-shard matrices, blob report merging, and impact-based PR test selection.
  Use whenever workflows change, the CI matrix needs sharding across Chromium Firefox WebKit and
  merging blob reports, Playwright container digests need updating, or PR runs need impacted test
  selection. Not for diagnosing test failures (failure-rca-and-flake-triage), editing environment
  allowlists (governance-and-compliance), or security scopes (authorized-security-testing).
---

# CI/CD, Sharding & Test Impact Selection

## Purpose
Keep Playwright pipelines fast, deterministic, and supply-chain-hardened across Chromium, Firefox, and WebKit.

## Scope
- **In scope:** `.github/workflows/*.yml`, `playwright.config.ts` reporter/shard settings, `node rag/cli.mjs impact`, `--only-changed`, blob merging (`npx playwright merge-reports`), and Playwright container digest alignment.
- **Out of scope:** Failure root-cause analysis (`failure-rca-and-flake-triage`) and environment host governance (`governance-and-compliance`).

## Responsibilities
- Maintain read-only top-level workflow `permissions`, OIDC federation (`azure/login@v2` / GitHub OIDC), SHA-pinned actions, digest-pinned `mcr.microsoft.com/playwright` container matching `@playwright/test` in `package.json`, and `harden-runner` egress blocking.
- Always scrub artifacts (`npm run scrub`) before `upload-artifact` and after `merge-reports` (7-day retention max).
- Include `@P0` smoke tests in PR impact selections; pass `--pass-with-no-tests` on sharded runs. Run the full suite on `main` and nightly schedules.

## Execution Instructions
1. For PR test selection, run `git diff --name-only origin/main...HEAD` and `node rag/cli.mjs impact <files>` (falling back to `npx playwright test --only-changed=origin/main`), always including `@P0` and running everything if config/fixtures changed.
2. Balance shard counts so p95 job duration stays <= 10 minutes across `chromium`, `firefox`, and `webkit`.
3. Keep `@playwright/test` and the CI container tag + `@sha256:` digest synchronized, then verify with `node scripts/check-pins.mjs`.
4. Merge shard blobs with `npx playwright merge-reports --reporter html,junit all-blob` followed by `node scripts/scrub-artifacts.mjs playwright-report`.

## Inputs and Outputs
- **Inputs:** Git diff, timing data from `reports/results.json`, `package.json`.
- **Outputs:** Hardened workflow YAML, shard matrix, merged scrubbed HTML/JUnit reports.

## Dependencies
- `scripts/check-pins.mjs`, `scripts/egress-list.mjs`, `scripts/scrub-artifacts.mjs`.

## Example
```yaml
container:
  image: mcr.microsoft.com/playwright:v1.65.1-noble@sha256:<digest>
```
