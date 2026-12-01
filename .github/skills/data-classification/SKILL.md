---
name: data-classification
description: >-
  Classifies a context bundle as public, internal, confidential or restricted from environment data
  class, path rules and personal-data detection before any Microsoft Azure OpenAI call, and picks the
  permitted gateway route. Use whenever context is assembled for a model, a new source is added to
  retrieval, or someone asks what may be sent to which model, or whether notes can be sent to an
  external or private Azure model. Not for redacting artifacts (artifact-redaction), configuring
  routes (model-gateway-config), or access control in retrieval (knowledge-retrieval).
---

# Data classification

Classify first; the class decides where the text may go.

## Non-negotiables
- Unclassified content is never sent to a model.
- `restricted` content never leaves (`BLOCK`); `confidential` content goes only to `azure-private-endpoint` zero-data-retention deployments.
- A class is never lowered to make a call succeed.

## Inputs and outputs
- **In:** context files or bundle
- **Out:** classification (`public` | `internal` | `confidential` | `restricted`) and allowed Azure route

## Procedure
1. Run `node scripts/classify-context.mjs <files...>`.
2. Enforce the highest class across all bundle inputs.
3. Pass `dataClass` to `scripts/lib/azure-llm.mjs` (`assertRoute`) before creating any `AzureOpenAI` client.

## Verify
- `node scripts/classify-context.mjs` and `node scripts/check-gateway.mjs` exit 0

## Evidence
Add to the evidence block: highest data class, selected Azure route. Hashes, ids and counts only — never secrets, tokens, personal data or raw untrusted text.

## Definition of Done
- Every Microsoft LLM call enforces its context classification route.
