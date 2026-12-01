---
name: llm-eval-gating
description: >-
  Gates changes to skills, prompts, the knowledge layer and generated tests on fixed thresholds —
  retrieval benchmark, AI test-quality KPIs (hallucinated fixtures, members and imports), and pinned
  Microsoft Azure OpenAI / Azure AI Foundry judge scoring via scripts/ai-eval-gate.mjs at
  temperature zero — producing GO or NO-GO in evals/results/gate.json. Use whenever skills, prompts,
  retrieval or generation change, a release is prepared, or someone asks whether AI quality
  regressed. Not for routing accuracy alone (skill-routing-eval), budgets (cost-budget-guard), or
  telemetry (telemetry-instrumentation).
---

# LLM evaluation gating

Gate on thresholds with a pinned Microsoft Azure judge, never on a feeling or a delta.

## Non-negotiables
- The judge deployment is pinned in `ai.judgeDeployment` (`AZURE_OPENAI_JUDGE_DEPLOYMENT`) and authenticates via Entra ID at temperature `0`.
- Never lower a threshold in the same change that needs it.
- Goldens hold no secrets or production data.

## Inputs and outputs
- **In:** goldens in `evals/goldens/`; `aiGates` thresholds in `.agents/qa.config.json`
- **Out:** `evals/results/retrieval.json`, `evals/results/kpis.json`, and `evals/results/gate.json` (`GO` / `NO-GO`)

## Procedure
1. Run deterministic checks: `node rag/cli.mjs bench --write` and `node rag/cli.mjs kpi --write`.
2. Run Azure OpenAI judge gate: `node scripts/ai-eval-gate.mjs` (or `npm run ai:eval`).
3. Inspect `evals/results/gate.json` and block merge on `NO-GO`.

## Verify
- `node scripts/ai-eval-gate.mjs` exits 0 and prints `GO`

## Evidence
Add to the evidence block: gate decision with each check, value and threshold. Hashes, ids and counts only — never secrets, tokens, personal data or raw untrusted text.

## Definition of Done
- AI changes ship only with a `GO` decision.
