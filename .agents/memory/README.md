# Agent Memory

- `project/` — Repository-specific verified lessons: `patterns.jsonl`, `defects.jsonl`, `architectural-decisions.jsonl`.
- `team/` — Cross-repo shared lessons: `best-practices.jsonl`, `migration-patterns.jsonl`, `security-findings.jsonl`.
- `pending/` — Staged proposals awaiting human approval (`node rag/cli.mjs memory approve <id> --by <identity> --approval governance/approvals/<id>.json`). Git-ignored and excluded from retrieval.

Entries are evidence-backed, PII/secret-redacted, and prompt-injection-scanned on write.
