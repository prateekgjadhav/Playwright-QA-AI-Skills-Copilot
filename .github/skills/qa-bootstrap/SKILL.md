---
name: qa-bootstrap
description: >-
  Performs read-only discovery of the repository test estate, CI, auth flows, and candidate
  environments, then proposes a validated .agents/qa.config.json on a branch for human review.
  Use whenever the QA skill pack is newly installed, qa.config.json has no environments, or someone
  asks to set up the skill pack, scan the test estate, onboard, or propose qa.config.json. Not for
  adding a single environment later (governance-and-compliance), CI sharding (ci-cd-and-sharding), or
  migrating legacy frameworks (migration-analysis).
---

# QA Bootstrap & Configuration Proposal

## Purpose
Onboard an unfamiliar repository safely in two human-gated phases: read-only discovery followed by a validated configuration proposal on a branch.

## Scope
- **In scope:** Scanning product docs, `package.json`, Playwright configs, existing specs/POMs, CI workflows, `.env.example` variable names, and writing `.agents/out/discovery-report.md` and `.agents/qa.config.json`.
- **Out of scope:** Reading secret files (`.env*`, `.auth/`), running tests against unverified hosts, or modifying production-like targets.

## Responsibilities
1. **Discovery (Read-Only):** Inventory product journeys, TypeScript/Playwright setup, existing page objects/fixtures, CI workflows, auth roles, and knowledge sources, citing `path:line` for every fact.
2. **Proposal (Branch Only):** Populate `.agents/qa.config.json` with confirmed non-production environments (including `owner`, `ticket`, `dataClass`, `hosts`, and `reviewBy` <= 90 days), `framework.roles`, `secrets.provider` (`azure-kv` or `ci-env`), `ai` Azure OpenAI/Foundry settings, and `telemetry`.

## Execution Instructions
1. Inspect `README*`, `package.json`, `playwright.config.*`, `src/`, `tests/`, and `.github/workflows/`.
2. Mark every discovered URL `UNVERIFIED`; exclude production, `www.*`, or public demo domains.
3. Write `.agents/out/discovery-report.md` with open questions and stop for owner confirmation.
4. Once confirmed, create a feature branch, update `.agents/qa.config.json`, run `node scripts/validate-config.mjs`, and open a PR.

## Inputs and Outputs
- **Inputs:** Repository tree, owner-confirmed non-production hostnames, secret store reference names, Azure OpenAI endpoint/deployment names.
- **Outputs:** `.agents/out/discovery-report.md`, `.agents/qa.config.json` diff on branch `qa-config/<ticket>`.

## Dependencies
- `scripts/validate-config.mjs`, `.agents/qa.config.schema.json`, `AGENTS.md` shared rules.

## Example
```json
{
  "name": "staging",
  "owner": "team:shop-qa",
  "ticket": "QA-104",
  "dataClass": "internal",
  "hosts": ["staging.shop.example.test"],
  "reviewBy": "2027-02-15"
}
```
