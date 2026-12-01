---
name: security-findings-report
description: >-
  Turns security test results into a CVSS-scored findings report that embeds the authorization record
  (scope id, digest, approver), with reproduction limited to what an owner needs and evidence
  redacted, and files findings to the tracker only with an approval attestation. Use whenever a scoped
  security run has finished or findings must be shared with owners. Not for running checks
  (security-headers-check, authz-session-testing, injection-testing, api-security-testing), verifying
  scope (security-scope-verify), or general evidence (evidence-report).
---

# Security findings report

A finding without its authorization record is not shareable.

## Gate
Disabled by default. Enabled only when listed in `qa.config.json` `skills.enabled` with a PR-reviewed `governance/approvals/` record, and external filing requires a separate `approval-attestation`. Chat approval is not approval.

## Non-negotiables
- Every report references a verified scope.
- No exploit chains or weaponized payloads; reproduction steps stop at what proves the issue.
- External filing needs a CODEOWNERS-approved `approval-attestation`.

## Inputs and outputs
- **In:** findings; the scope record under `governance/scopes/`
- **Out:** `reports/security/<scope-id>.md`

## Procedure
1. Score each finding with CVSS and affected asset.
2. Embed `scope_id`, scope sha256 digest, `ticket`, and `authorized_by`.
3. Redact evidence and run `node scripts/secrets-scan.mjs`.
4. Request external-filing approval through `approval-attestation`.

## Verify
- report references a valid scope
- `node scripts/secrets-scan.mjs` exits 0

## Evidence
Add to the evidence block: report digest, findings by severity. Hashes, ids and counts only — never secrets, tokens, personal data or raw untrusted text.

## Definition of Done
- Owners receive redacted, scored findings with their authorization record.
