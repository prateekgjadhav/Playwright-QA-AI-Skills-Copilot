---
name: waiver-registry
description: >-
  Requests a governance waiver as one entry in governance/waivers.json — one rule, one path, a reason,
  ticket, owner, a different approver, creation date and expiry of at most 90 days — backed by an
  identity-bound approval record. Use whenever a governance rule cannot be met for a justified
  reason, such as a third-party widget without an accessible name, or someone needs an exception to a
  rule. Not for flaky tests (flake-quarantine), fixing the violation (governance-lint), or security
  scope (security-scope-verify), or how to approve it (approval-attestation).
---

# Waiver registry

An exception is a dated promise to fix, owned by a named person.

## Gate
Disabled by default. Enabled only when listed in `qa.config.json` `skills.enabled` with an approval record, and each waiver needs a PR-reviewed `governance/approvals/<id>.json` record. Chat approval is not approval.

## Non-negotiables
- One rule and one exact path per entry; wildcards (`*`, `?`) are forbidden.
- `approver` must differ from `owner`; duration at most 90 days.
- Expired waivers fail CI; renewal requires new approval.

## Inputs and outputs
- **In:** rule violation and justification
- **Out:** `governance/waivers.json` entry + `governance/approvals/<id>.json`

## Procedure
1. Add the entry to `governance/waivers.json` with `id`, `rule`, `path`, `reason`, `ticket`, `owner`, `approver`, `created`, `expires`, `approval`.
2. Create `governance/approvals/<id>.json` via `approval-attestation`.
3. Validate with `node scripts/policy-input.mjs` and `opa eval -d policy`; ESLint honors only approved, unexpired entries.

## Verify
- OPA waiver rules pass and `npm run verify` exits 0

## Evidence
Add to the evidence block: waiver id, expiry, approval path. Hashes, ids and counts only — never secrets, tokens, personal data or raw untrusted text.

## Definition of Done
- The exception is narrow, approved, time-boxed, and visible.
