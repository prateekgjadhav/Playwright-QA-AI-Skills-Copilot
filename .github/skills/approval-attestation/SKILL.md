---
name: approval-attestation
description: >-
  Obtains an identity-bound PR review and signed approval record for a gated action — waiver,
  quarantine, baseline update, knowledge promotion, enabling an optional skill, defect filing or risk
  acceptance — via CODEOWNERS-protected pull requests and governance/approvals/<id>.json verified by
  OPA policy. Use whenever a T3 action needs approval or someone asks how to approve a gated change,
  or someone asks how to approve something or requests sign-off. Not for the waiver content
  (waiver-registry), security testing scope (security-scope-verify), or release verification
  (release-signing-verify), or pending memory entries (knowledge-provenance).
---

# Approval attestation

Approval in a chat is not approval; a PR-reviewed, identity-bound approval record checked by OPA is.

## Gate
Disabled by default. It is enabled for a repository only when listed in `qa.config.json` `skills.enabled` with an approval record under `governance/approvals/`, and each external action needs its own record. Chat approval is not approval.

## Non-negotiables
- Never accept "yes" in a conversation as approval.
- `requester` and `approver` must differ; branch protection and CODEOWNERS enforce required reviewers and prevent self-review.
- Every record binds `action`, `subject`, `digest`, and an RFC 3339 `expires` timestamp.

## Inputs and outputs
- **In:** the action; the subject path and sha256
- **Out:** `governance/approvals/<id>.json` reviewed via PR by CODEOWNERS

## Procedure
1. Create `governance/approvals/<id>.json` with `id`, `action`, `subject`, `requester`, `approver`, `digest`, and `expires`.
2. Open a pull request for CODEOWNERS review (`requester !== approver`).
3. Validate with `node scripts/policy-input.mjs` and `opa eval -d policy -i .agents/out/policy-input.json 'data.qa.deny'`.

## Verify
- `data.qa.deny` returns `[]`

## Evidence
Add to the evidence block: approval id, approver identity, digest. Hashes, ids and counts only — never secrets, tokens, personal data or raw untrusted text.

## Definition of Done
- The gated action has a PR-reviewed, OPA-verified approval record.
