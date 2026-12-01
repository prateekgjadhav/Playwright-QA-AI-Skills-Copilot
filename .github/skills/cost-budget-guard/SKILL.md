---
name: cost-budget-guard
description: >-
  Enforces token and cost budgets per session and day from qa.config.json against Azure OpenAI
  telemetry logs and HTTP 429 retry-after responses, warns at 80 percent and stops at 100 percent
  without silently switching to an unapproved model. Use whenever a session starts, the gateway
  returns 429, spend looks unusual, or someone asks how much the agent is costing. Not for changing
  routes (model-gateway-config), telemetry setup (telemetry-instrumentation), or eval gates
  (llm-eval-gating).
---

# Cost budget guard

A budget is a stop, not a suggestion.

## Non-negotiables
- Never raise a budget inside a session; a temporary increase needs a PR-reviewed `approval-attestation`.
- Never downgrade the Azure OpenAI / Azure AI Foundry deployment silently to stay under budget.

## Inputs and outputs
- **In:** `ai.budgets`; `.agents/telemetry/llm-calls.jsonl`
- **Out:** token usage and budget status

## Procedure
1. Inspect `.agents/telemetry/llm-calls.jsonl` and `ai.budgets` (`sessionTokens`, `dailyTokens`).
2. Confirm `callWithRetryAndBudget` in `scripts/lib/azure-llm.mjs` is enforced; warn at 80% and halt at 100%.
3. Handle Azure OpenAI HTTP `429` with bounded backoff respecting `retry-after` headers and isolate high-spend skills.

## Verify
- usage stays within `ai.budgets` and `node scripts/check-gateway.mjs` exits 0

## Evidence
Add to the evidence block: tokens used, remaining budget. Hashes, ids and counts only — never secrets, tokens, personal data or raw untrusted text.

## Definition of Done
- No session exceeded its configured token budget.
