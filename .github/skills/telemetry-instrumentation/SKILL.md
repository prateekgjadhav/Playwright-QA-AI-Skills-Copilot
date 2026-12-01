---
name: telemetry-instrumentation
description: >-
  Configures OpenTelemetry for telemetry spans — invoke_agent, chat, and execute_tool spans using
  telemetry/span-contract.json attributes exported via OTLP or Azure Monitor with
  telemetry.captureContent fixed to false. Use whenever telemetry is set up or changed, spans are
  missing, or someone asks how to observe what was done, how agent activity is observed, or to set
  up OpenTelemetry. Not for budgets (cost-budget-guard), evaluation gates (llm-eval-gating), or
  model routes (model-gateway-config).
---

# Telemetry instrumentation

Trace decisions, not content.

## Non-negotiables
- `telemetry.captureContent` must stay `false`; prompts, completions, secrets, and retrieved text are never exported.
- All GenAI span attributes must match `telemetry/span-contract.json`.

## Inputs and outputs
- **In:** `telemetry.otlpEndpoint` or `APPLICATIONINSIGHTS_CONNECTION_STRING`
- **Out:** verified exporter configuration and passing telemetry contract check

## Procedure
1. Configure `telemetry.otlpEndpoint` or Azure Monitor connection env in `.agents/qa.config.json` via `config-proposal`.
2. Ensure `rag/otlp.mjs` and `scripts/lib/azure-llm.mjs` emit spans conforming to `telemetry/span-contract.json`.
3. Run `node scripts/check-telemetry-contract.mjs`.

## Verify
- `node scripts/check-telemetry-contract.mjs` exits 0

## Evidence
Add to the evidence block: contract validation status and sample span metadata. Hashes, ids and counts only — never secrets, tokens, personal data or raw untrusted text.

## Definition of Done
- Telemetry exports metadata-only spans matching the pinned contract.
