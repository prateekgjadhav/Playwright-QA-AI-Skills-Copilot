---
name: model-gateway-config
description: >-
  Declares the repository's Microsoft Azure OpenAI / Azure AI Foundry model routes in
  gateway/routes.json — which pinned deployment serves each data class with token budget shares — and
  validates that restricted data is blocked, confidential data uses azure-private-endpoint, and no
  route uses a floating alias. Use whenever a model deployment is added, replaced or moved between
  routes, or a data class needs a private Azure OpenAI route. Not for classifying content
  (data-classification), budgets at run time (cost-budget-guard), or evaluation of the model
  (llm-eval-gating).
---

# Model gateway configuration (Microsoft Azure OpenAI / AI Foundry)

The route follows the data class, and the Azure deployment behind it never floats.

## Non-negotiables
- Only Microsoft `azure-openai` or `azure-ai-foundry` providers are permitted.
- `restricted` is always `BLOCK`; `confidential` routes require `network: "azure-private-endpoint"`.
- Deployment IDs must be pinned versions; aliases like `latest` are rejected.
- Route changes require a passing `llm-eval-gating` run.

## Inputs and outputs
- **In:** route update request
- **Out:** `gateway/routes.json` diff

## Procedure
1. Update the deployment or private endpoint in `gateway/routes.json`.
2. Run `node scripts/check-gateway.mjs`.
3. Run `llm-eval-gating` (`node scripts/ai-eval-gate.mjs`) before merge.

## Verify
- `node scripts/check-gateway.mjs` exits 0
- `node scripts/ai-eval-gate.mjs` outputs `GO`

## Evidence
Add to the evidence block: route diff summary, gate result. Hashes, ids and counts only — never secrets, tokens, personal data or raw untrusted text.

## Definition of Done
- Routes comply with Microsoft Azure data-class policy and pass evaluation.
