---
name: governed-test-healing
description: >-
  Repairs confirmed UI locator drift in Page Objects and Modules via scripts/heal.mjs and the
  Playwright Healer agent using diff-first proposals, never modifying specs or weakening assertions.
  Use whenever UI changes break selectors, broken locators need healing via heal.mjs, or Playwright
  Healer diffs must be reviewed before applying to page objects. Not for root-cause analysis of
  non-locator failures (failure-rca-and-flake-triage) or initial UI/page object authoring
  (playwright-ui-authoring).
---

# Governed Test Healing

## Purpose
Safely recover from legitimate UI selector drift by generating reviewable Page Object patches backed by accessibility-tree evidence.

## Scope
- **In scope:** Running `scripts/heal.mjs` (dry-run proposal first, `--apply` after review), reviewing Playwright Healer agent diffs, and re-verifying healed tests.
- **Out of scope:** Editing `.spec.ts` files, loosening assertions, adding `test.fixme`/`test.skip`, or healing failures where the original element still exists (`failure-rca-and-flake-triage`).

## Responsibilities
- Always run dry-run proposals first (`healing.patch` + `healing-report.md`); never auto-apply low-confidence (`< 0.8`) guesses.
- Restrict `--live` snapshot checks strictly to allowlisted non-production hosts (`qa.config.json`).
- Patch only `src/pages/**` or `src/modules/**` — never specs, and never create `.bak` backup files (git is the rollback).

## Execution Instructions
1. Run `node scripts/heal.mjs --results reports/results.json` (add `--live <allowlisted-url>` only if local snapshots under `.agents/discovery/pages` are absent).
2. Review `reports/healing/healing-report.md` and `healing.patch`: reject `target-still-present` (timing flake) and `kind-absent` (product change).
3. Apply accepted proposals with `node scripts/heal.mjs --apply`.
4. Run `npm run verify` and execute affected tests with `--repeat-each=3`.

## Inputs and Outputs
- **Inputs:** `reports/results.json`, ARIA snapshots or allowlisted live URL.
- **Outputs:** `reports/healing/healing-report.md`, `reports/healing/healing.patch`, updated `src/pages/*.ts`.

## Dependencies
- `scripts/heal.mjs`, `rag/targets.mjs`, `eslint/qa-rules.mjs`.

## Example
```bash
node scripts/heal.mjs --results reports/results.json
node scripts/heal.mjs --results reports/results.json --apply
```
