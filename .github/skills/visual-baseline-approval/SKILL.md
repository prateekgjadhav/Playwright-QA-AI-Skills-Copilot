---
name: visual-baseline-approval
description: >-
  Prepares a baseline-update pull request with before, after and diff images regenerated in the pinned
  runner image, and requires an identity-bound approval from the design QA owners before the new
  baselines merge. Use whenever a visual diff reflects an intended UI change and the baselines must be
  accepted, or the visual diff is intended and the snapshots must be updated. Not for writing visual
  assertions (visual-snapshot-authoring), investigating an unexpected diff (failure-rca), or approving
  waivers (waiver-registry).
---

# Visual baseline approval

A baseline change is a product decision; a person with the right role makes it.

## Gate
Disabled by default. Enabled only when listed in `qa.config.json` `skills.enabled` with an approval record, and each baseline merge needs PR-reviewed `approval-attestation`. Chat approval is not approval.

## Non-negotiables
- Baselines are regenerated only by `.github/workflows/update-baselines.yml` in the pinned container, never locally.
- Baseline updates never share a pull request with code changes.
- No self-approval: approver must differ from requester and belong to `@org/design-qa`.

## Inputs and outputs
- **In:** CI diff artifacts; intended UI ticket
- **Out:** dedicated `visual-baseline` PR with approval record

## Procedure
1. Confirm the diff matches an approved product change (link ticket).
2. Dispatch `.github/workflows/update-baselines.yml` with the ticket ID.
3. Open a dedicated baseline PR and obtain `@org/design-qa` approval via `approval-attestation`.

## Verify
- workflow exits 0 and `@org/design-qa` approves

## Evidence
Add to the evidence block: pull request ref, approval id, approver identity. Hashes, ids and counts only — never secrets, tokens, personal data or raw untrusted text.

## Definition of Done
- New baselines merged with verified CODEOWNERS approval.
