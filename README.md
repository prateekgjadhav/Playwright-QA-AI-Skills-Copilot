# Enterprise Playwright AI Skill Pack — Microsoft Edition

Production-ready **Playwright TypeScript** test automation framework, **64 GitHub Copilot Agent Skills**, governed **Microsoft Azure OpenAI / Azure AI Foundry** integration, and local-first **RAG / MCP** knowledge engine.

> For the complete architecture blueprint, all 64 skill specifications, Microsoft LLM integration design, step-by-step setup guide, and validation report, read [Enterprise_Playwright_AI_Skill_Pack_Microsoft_Edition.md](./Enterprise_Playwright_AI_Skill_Pack_Microsoft_Edition.md).

---

## Core Architecture Guarantees

- **Strict Microsoft AI Stack:** Built exclusively for **GitHub Copilot** (`.github/copilot-instructions.md`, `.github/agents/*.agent.md`, `.github/skills/`, `.github/hooks/qa-governance.json`), **VS Code MCP** (`.vscode/mcp.json`), **Azure OpenAI / Azure AI Foundry** (`openai` `AzureOpenAI` + `@azure/identity` `DefaultAzureCredential`), and **Azure Key Vault** (`azure-kv` via OIDC).
- **100% Deterministic Playwright Runtime:** Playwright tests execute deterministically with **zero LLM calls at test runtime**. Models assist strictly during scenario planning, authoring, failure RCA, governed healing, and release evaluation.
- **Complete 64-Skill Library (T0–T4):** Every skill lives under `.github/skills/<name>/SKILL.md` with Copilot frontmatter (`name`, `description`), centralized rules in [AGENTS.md](./AGENTS.md), and tier/default metadata in [.agents/skills-catalog.json](./.agents/skills-catalog.json).
- **Machine-Enforced Governance:** Copilot PreToolUse/PostToolUse hooks (`hooks/*.mjs`), 10 AST ESLint rules (`eslint/qa-rules.mjs` with `noInlineConfig`), OPA policy rules (`policy/qa.rego`), fail-closed environment allowlists, artifact scrubbing (`scripts/scrub-artifacts.mjs`), and T4 scope verification.

---

## Repository Map

| Area | Purpose | Key Files |
|---|---|---|
| **Copilot Orchestration** | Shared operating contract, always-on coding norms, tool hooks, custom agents | `AGENTS.md`, `.github/copilot-instructions.md`, `.github/hooks/qa-governance.json`, `.github/agents/*.agent.md` |
| **64 Agent Skills** | Modular `SKILL.md` playbooks across 9 categories (`T0`–`T4`) | `.github/skills/*/SKILL.md`, `.agents/skills-catalog.json`, `tests/skills/trigger-cases.json` |
| **Microsoft AI & Telemetry** | Entra ID `AzureOpenAI` client, data-class routing, token budgets, OTLP spans, AI eval gate | `scripts/lib/azure-llm.mjs`, `src/ai/azure-client.ts`, `gateway/routes.json`, `telemetry/span-contract.json`, `scripts/ai-eval-gate.mjs` |
| **Knowledge & MCP** | Zero-dependency hybrid BM25 + vector + KG RAG engine & stdio MCP server | `rag/*.mjs`, `.vscode/mcp.json`, `mcp.lock.json`, `prompts/*.md` |
| **Governance & Guardrails** | Fail-closed config loader, AST ESLint rules, OPA policies, JSON waivers/quarantine/scopes, hooks | `scripts/lib/qa-config.mjs`, `eslint/qa-rules.mjs`, `policy/qa.rego`, `governance/`, `hooks/*.mjs` |
| **Playwright Framework** | Page Objects, Modules, synthetic Factories, `egressGuard` + `secretProvider` fixtures, 8 test suites | `playwright.config.ts`, `src/`, `tests/{auth.setup.ts,a11y,api,contract,e2e,perf,sec,visual}` |
| **Pack Verification Tests** | Self-contained Node test suite for governance, hooks, RAG, MCP, and scrubber | `tests-pack/*.test.mjs`, `scripts/*.mjs` |

---

## Quick Start

### 1. Install Dependencies & Browsers
```bash
npm ci --ignore-scripts
npx playwright install --with-deps chromium firefox webkit
```

### 2. Run Offline Pack Verification
Validate all 64 skills, static security/Microsoft-LLM scans, prompt integrity, Azure gateway routes, telemetry contract, secret hygiene, and Node pack tests:
```bash
npm run verify:pack
node scripts/secrets-scan.mjs
npm run test:pack
```

### 3. Configure Environment & Azure Access
1. Ask Copilot to scan the repository read-only (`repo-discovery`) and populate `.agents/qa.config.json` on a branch (`config-proposal`).
2. Sign in with Microsoft Entra ID and export your Azure OpenAI variables (see `.env.example`):
   ```bash
   az login
   export AZURE_OPENAI_ENDPOINT="https://<your-resource>.openai.azure.com"
   export AZURE_OPENAI_CHAT_DEPLOYMENT="gpt-4o-2024-11-20"
   export AZURE_OPENAI_JUDGE_DEPLOYMENT="gpt-4o-2024-11-20"
   ```
3. Build the local knowledge index and validate config/code:
   ```bash
   node rag/cli.mjs ingest
   node scripts/mcp-pin.mjs --write --server qa-knowledge
   npm run verify
   ```

### 4. Execute Tests
```bash
QA_ENV=staging npx playwright test --grep @smoke
```

---

## Common Scripts (`package.json`)

- `npm run verify:pack` — Runs `check-skills`, `skill-scan`, `check-prompts`, `check-gateway`, and `check-telemetry-contract`.
- `npm run verify:code` — Validates `.agents/qa.config.json`, TypeScript (`tsc --noEmit`), AST ESLint rules, and `playwright test --list`.
- `npm run verify` — Full governance gate (`verify:pack` + `verify:code`).
- `npm run test:pack` — Runs `node --test tests-pack/*.test.mjs`.
- `npm run ai:eval` — Executes `scripts/ai-eval-gate.mjs` (retrieval benchmark, spec KPIs, and optional Azure OpenAI judge).
- `npm run scrub` — Redacts registered secrets, cookies, headers, JWTs, and `.auth/` from Playwright traces and HTML reports.
- `npm run pins` — Audits `package-lock.json`, GitHub Actions SHA pins, and Playwright container `@sha256:` digests.

> Note: `.agents/qa.config.json` ships intentionally with empty `environments[]` (fail-closed) until configured for your non-production environment, and `.github/workflows/*.yml` require `package-lock.json` and commit-SHA / `@sha256:` pins before `npm run pins` exits `0`.
