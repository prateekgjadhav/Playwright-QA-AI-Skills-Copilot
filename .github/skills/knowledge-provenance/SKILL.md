---
name: knowledge-provenance
description: >-
  Handles agent write-back to project knowledge and memory: proposals land in .agents/memory/pending/
  with source, author, evidence ids, sha256, classification and ACL, are redacted and injection-scanned,
  and are promoted to the trusted tier only with a PR-reviewed approval record. Use whenever a learning,
  RCA or pattern should be remembered, staged knowledge awaits review, or poisoned knowledge must be
  revoked, or pending memory entries must be approved. Not for retrieving knowledge
  (knowledge-retrieval), approvals in general (approval-attestation), or ingesting repository files
  (knowledge-retrieval).
---

# Knowledge provenance

Memory is a supply chain: provenance in, approval to promote, revocation out.

## Gate
Disabled by default. Enabled only when listed in `qa.config.json` `skills.enabled` with an approval record, and each promotion requires `approval-attestation`. Chat approval is not approval.

## Non-negotiables
- Never write to the trusted memory tier directly; `memory write` only stages into `.agents/memory/pending/`.
- `memory approve` requires `--by <identity>` and `--approval governance/approvals/<id>.json`.
- Staged content is excluded from retrieval until promoted.

## Inputs and outputs
- **In:** learning with evidence ids
- **Out:** staged entry; after approval, promoted entry with provenance

## Procedure
1. Stage entry: `node rag/cli.mjs memory write --scope project --kind pattern --title "..." --content "..." --evidence <ids>`.
2. Obtain CODEOWNERS approval record via `approval-attestation`.
3. Promote: `node rag/cli.mjs memory approve <id> --by <identity> --approval governance/approvals/<id>.json`.
4. Revoke poisoned entries: `node rag/cli.mjs memory reject <id>` or remove promoted line and re-ingest.

## Verify
- promoted entry carries approver metadata and passes `tests-pack/rag.test.mjs`

## Evidence
Add to the evidence block: staged id, approval path. Hashes, ids and counts only — never secrets, tokens, personal data or raw untrusted text.

## Definition of Done
- Only reviewed, attributable knowledge reaches retrieval.
