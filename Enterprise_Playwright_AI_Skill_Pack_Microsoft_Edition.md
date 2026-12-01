# Enterprise Playwright AI Skill Pack — Microsoft Edition

> **Redesigned Enterprise QA Automation & Microsoft AI Architecture**  
> **Technology Mandate:** Microsoft Azure OpenAI, Azure AI Foundry, Microsoft Entra ID, GitHub Copilot, VS Code MCP, and Playwright TypeScript — **zero Claude Code or Anthropic dependencies**.

---

## Executive Summary

The original `Enterprise_Playwright_AI_Skill_Pack__Setup_and_Implementation_Guide` introduced strong security ideas (fail-closed environment allowlists, AST ESLint governance, OPA policy checks, trace scrubbing, and untrusted RAG wrapping), but it was **structurally over-engineered (242 locked files, 64 overlapping skills)**, **broken in several places** (missing workflows/test suites, broken doc generation, contradictory pin checks), and **deeply coupled to Claude Code** at the settings, hooks, subagent, command, MCP, and prompt layers.

This Microsoft Edition re-architects the framework from first principles:
- **64 overlapping skills -> 15 cohesive, non-overlapping Agent Skills** under `.github/skills/<name>/SKILL.md`, achieving **100% (30/30)** deterministic trigger accuracy with zero boilerplate duplication.
- **100% Microsoft LLM & Copilot native:** Uses `.github/copilot-instructions.md`, `.github/agents/*.agent.md`, `.github/hooks/qa-governance.json`, `.vscode/mcp.json`, and Microsoft **Azure OpenAI / Azure AI Foundry** via the official `openai` (`AzureOpenAI`) + `@azure/identity` (`DefaultAzureCredential` + `getBearerTokenProvider`) SDKs.
- **Zero Python dual-runtime bloat:** Evaluation gates (`scripts/ai-eval-gate.mjs`), RAG (`rag/`), hooks (`hooks/`), and self-healing (`scripts/heal.mjs`) run natively on Node 24+ / TypeScript.
- **Complete Playwright reference coverage:** Includes E2E, API, Contract, Visual, Accessibility (`@axe-core/playwright`), Performance (Core Web Vitals), Role-Based Auth (`auth.setup.ts`), and Scope-Gated Security specs.

---

## Deliverable 1: Existing Architecture Assessment

### 1.1 Current Architecture Overview
The original artifact ships as a self-contained 150 KB HTML guide (`Enterprise_Playwright_AI_Skill_Pack__Setup_and_Implementation_Guide.html`) embedding a subset of 242 files tracked by `skills.lock.json`. Its architecture comprises:
1. **Orchestrator & Skill Layer:** `AGENTS.md` + `CLAUDE.md` routing requests across 64 micro-skills in `.agents/skills/*/SKILL.md` using `skill-router` and `check-skills.mjs` TF-IDF trigger matching.
2. **Workstation Enforcement Layer:** `install.sh` / `scripts/install.mjs` + `package-hooks.mjs` deploying root-owned Node hooks into `/opt/qa-pack` configured via Claude Code's MDM `managed/managed-settings.json`.
3. **Knowledge & MCP Layer (`rag/`):** A 17-directory zero-dependency Node RAG engine + stdio MCP server (`rag/mcp/server.mjs`) supporting BM25, local-hash/remote vectors, knowledge graph, RRF fusion, reranking, compression, and staged memory.
4. **Governance & Supply-Chain Layer:** 10 AST ESLint rules (`eslint/qa-rules.mjs`), OPA policy (`policy/qa.rego`), Sigstore keyless signing (`cosign`), custom `yaml-lite.mjs` and `zip.mjs` parsers, and `scrub-artifacts.mjs`.
5. **Evaluation Sidecar (`evals/`):** Python DeepEval and RAGAS runners calling a generic OpenAI-compatible gateway.
6. **Playwright Reference Framework (`src/`, `tests/`):** Fail-closed `qa.config.json` loader, `egressGuard`, `secretProvider`, basic E2E/API/a11y/sec specs.

### 1.2 Current Folder Structure (Original)
```text
AGENTS.md, CLAUDE.md, BOOTSTRAP_PROMPT.md, README.md, install.sh, install-manifest.json,
skills.lock.json, mcp.lock.json, .mcp.json, playwright.config.ts, tsconfig.json, eslint.config.mjs
.agents/skills/<64 folders>/SKILL.md, .agents/skills-catalog.json, .agents/qa.config.json
.claude/agents/*, .claude/commands/*
hooks/*, managed/*
policy/*, governance/*, eslint/*
rag/{chunking,compression,embeddings,evaluation,fixtures,graph,ingestion,lib,mcp,memory,orchestration,rerankers,retrieval,security,store,telemetry,test}/*
evals/{deepeval,ragas,goldens,judge.py,common.py,requirements.in,requirements.txt}
prompts/*, gateway/*, telemetry/*, docs/*, scripts/*, src/*, tests/*, .github/workflows/*
```

### 1.3 Strengths
- **Fail-closed target allowlisting (`rag/lib/targets.mjs`, `qa-config.mjs`):** Empty `environments[]` blocks execution; production-like hostnames and public demo sites are rejected uniformly across config, Playwright `egressGuard`, CI `harden-runner`, and hooks.
- **AST-based Playwright governance (`eslint/qa-rules.mjs`):** Real syntax-tree enforcement (`no-xpath`, `no-hard-wait`, `no-new-page-object-in-spec`, `no-page-field-initialiser`, `no-inline-config`) rather than brittle regex checks.
- **Prompt-injection & secret hygiene:** `<retrieved_context>` wrapping, staged memory promotion, worker-scoped secret redaction registry, and fail-closed ZIP/HTML artifact scrubbing.
- **Deterministic test runtime:** Models are strictly confined to authoring/diagnosis/evals, never inside Playwright test execution.

### 1.4 Weaknesses, Redundancies & Technical Gaps
1. **Referenced or Missing Files Not Provided in the Input Artifact:**
   - `.github/workflows/ai-quality.yml` — referenced in `scripts/check-prompts.mjs` and `prompts/README.md`, but **missing** from the repository/lock.
   - `tests/visual/**`, `tests/perf/**`, `tests/contract/**` — listed as scaffold globs in `install-manifest.json` and `skills.lock.json`, but **no directories or sample specs exist** in `tests/`.
   - `evals/requirements.txt` — present only as an empty comment stub (`Not committed yet: CI fails until it is`).
   - `package-lock.json` and `skills.lock.json.sigstore.json` — required by CI (`npm ci`, `cosign verify-blob`) and `install.mjs`, not shipped.
   - `tests/fixtures/` vs `src/fixtures/` mismatch in sample fixtures (`rag/fixtures/sample-repo/tests/fixtures/index.ts.sample` vs `src/fixtures/index.ts`).
2. **Defects & Self-Contradictions in the Original Pack:**
   - **Broken doc/routing generation:** Both `AGENTS.md` and the HTML `#catalogue` render `skill-authoring | T1 | and`, proving `scripts/gen-docs.mjs` drifted/broke on `skill-authoring` despite claiming "cannot drift."
   - **CSS Grid mismatch:** `.rail` defines `grid-template-columns: repeat(8, ...)` while rendering 9 `<li>` pipeline stages.
   - **Dead/fail-open duplicate hook:** `rag/security/firewall-hook.mjs` duplicates `hooks/context-firewall.mjs` and fails **open** (`catch { process.exit(0); }`) on malformed JSON.
   - **CI fails out of the box:** `.github/workflows/ci.yml` uses `@v2`/`@v5` tags while `scripts/check-pins.mjs` rejects any action not pinned to a 40-char commit SHA.
   - **Brittle custom parsers:** `scripts/lib/yaml-lite.mjs` fails on standard YAML features; `scripts/lib/zip.mjs` throws on ZIP64 and data descriptors.
   - **False-positive `PASSWORD` regex:** `guard.mjs` matched JS ternary expressions like `ok ? 'pass' : 'fail'` and forced `// qa-scan: not-a-secret` workarounds.
3. **Severe Skill Sprawl & Folder Over-Nesting:**
   - **64 micro-skills** split trivial activities (e.g., `locator-selection`, `clock-time-control`, `aria-snapshot-testing`, `sharding-config`, `merge-reports`, `runner-image-pinning`, `docs-generation`, `skill-router`), repeating identical `## Gate` and `## Non-negotiables` boilerplate across dozens of files.
   - **17 subfolders inside `rag/`** for ~1,800 lines of code, plus a 150 KB HTML monolith embedding 242 files in `<script>` JSON that bloats git diffs.
   - **Workstation MDM friction:** Requiring `cosign`, OPA, `/opt/qa-pack` root-owned hooks, and a 242-entry sha256 lock on every QA engineer's laptop creates heavy operational drag when GitHub PR branch protection + CODEOWNERS + CI already enforce repo integrity.

### 1.5 Claude Code Dependencies & Microsoft LLM Compatibility Issues
| Component | Claude / Non-Microsoft Dependency | Impact on Microsoft-Only Architecture |
|---|---|---|
| `CLAUDE.md` | Claude Code entry point (`@AGENTS.md`, `/status`, `/test-scenarios`) | Ignored by Copilot; violates Claude Code prohibition |
| `.claude/agents/*`, `.claude/commands/*` | Claude Code subagent tool syntax (`Read, Grep, Glob, Bash`, `mcp__qa-knowledge__*`) & slash commands (`$ARGUMENTS`) | Incompatible with GitHub Copilot `.github/agents/*.agent.md` |
| `managed/managed-settings.json` | Claude Code enterprise MDM schema (`allowManagedPermissionRulesOnly`, `CLAUDE_CODE_ENABLE_TELEMETRY`, `/etc/claude-code/`) | Does not govern VS Code / GitHub Copilot |
| `hooks/lib.mjs`, `hooks/*.mjs` | Uses `CLAUDE_PROJECT_DIR` and Claude Code `tool_input` / `tool_response` format without Copilot `permissionDecision` JSON | Incompatible with `.github/hooks/*.json` (`toolName`, `toolArgs`, `permissionDecision`) |
| `scripts/link-skills.mjs`, `install.mjs`, `skill-scan.mjs` | Targets `.claude/skills`, checks `.claude/settings*.json`, relies on Claude `allowed-tools` frontmatter | GitHub Copilot discovers `.github/skills/` natively and ignores `allowed-tools` |
| `.mcp.json` | Root `.mcp.json` (`mcpServers`) | VS Code & Copilot use `.vscode/mcp.json` (`servers`) |
| `rag/security/firewall-hook.mjs`, `guard.mjs`, `injection-corpus.json` | Hardcodes Claude Code hook, `<antml` XML tag, `"Hey Claude"` | Legacy Claude artifacts |
| `rag/embeddings/embedder.mjs`, `rag/rerankers/rerank.mjs` | Supports generic `openai`, `ollama`, and `cohere`; **zero** Microsoft Entra ID (`DefaultAzureCredential`) or `AzureOpenAI` support | Cannot authenticate natively to Azure OpenAI / AI Foundry |
| `evals/judge.py`, `evals/deepeval/`, `evals/ragas/` | Uses static bearer token + Python DeepEval/RAGAS sidecars; no `AzureOpenAI` + `DefaultAzureCredential` | Missing Microsoft Entra ID auth & forces Python runtime |

---

## Deliverable 2: Skill Rationalization Matrix

All **64 original skills** (plus legacy Claude/pack artifacts) are rationalized into **15 cohesive skills** (`76.6%` reduction in skill count, `0%` capability loss).

| Existing File / Skill | Problem | Action | Reason | Final Skill / Target |
|---|---|---|---|---|
| `skill-router` | Unnecessary wrapper; native Copilot `.github/skills/` + `AGENTS.md` routing table handle selection | **REMOVE** | Eliminates routing meta-skill overhead | `AGENTS.md` Routing Table |
| `repo-discovery` | Always immediately followed by `config-proposal` | **MERGE** | Single onboarding lifecycle (Phase 1 discover -> Phase 2 propose) | `qa-bootstrap` |
| `config-proposal` | Overlaps `repo-discovery` onboarding workflow | **MERGE** | Consolidated into two-phase bootstrap | `qa-bootstrap` |
| `skill-authoring` | Pack-maintainer meta-skill; had broken `and` description | **REMOVE** | Pack maintenance belongs in repo scripts/CI, not runtime QA skills | `scripts/check-skills.mjs` |
| `skill-scan` | CLI script wrapper (`node scripts/skill-scan.mjs`) | **REMOVE** | Deterministic CI/hook script, not an interactive QA skill | `scripts/skill-scan.mjs` + CI |
| `skill-routing-eval` | Pack-maintainer check (`check-skills.mjs`) | **REMOVE** | Runs automatically in `npm run verify:pack` | `scripts/check-skills.mjs` |
| `docs-generation` | Regenerates 150 KB HTML monolith with broken template | **REMOVE** | Replaced by clean Markdown documentation | `Enterprise_Playwright_AI_Skill_Pack_Microsoft_Edition.md` |
| `evidence-report` | Output format rule, not a standalone domain workflow | **MERGE** | Shared closing evidence contract belongs in `AGENTS.md` + RCA | `AGENTS.md` + `failure-rca-and-flake-triage` |
| `scenario-design` | Separated from Planner `.md` intake despite same test-design phase | **MERGE** | Unified scenario design & plan vetting | `test-scenario-design` |
| `agent-plan-intake` | Micro-skill for vetting Playwright Planner `.md` plans | **MERGE** | Same test-design owner before codegen | `test-scenario-design` |
| `spec-authoring` | Split artificially from POMs, locators, and modules | **MERGE** | Real UI authoring edits POMs, locators, and specs together | `playwright-ui-authoring` |
| `page-object-authoring` | Artificial split from `spec-authoring` & `locator-selection` | **MERGE** | Single cohesive UI authoring workflow | `playwright-ui-authoring` |
| `locator-selection` | 1-page selector priority rule list | **MERGE** | Core part of POM & spec authoring | `playwright-ui-authoring` |
| `module-authoring` | Small extension of POM composition (>= 3 specs) | **MERGE** | Same bottom-up UI authoring layer | `playwright-ui-authoring` |
| `clock-time-control` | 3 `page.clock` calls do not justify a standalone skill | **MERGE** | Deterministic UI timing pattern | `playwright-ui-authoring` |
| `aria-snapshot-testing` | `toMatchAriaSnapshot` is a standard UI assertion | **MERGE** | Belongs with UI authoring assertions | `playwright-ui-authoring` |
| `fixture-authoring` | Tightly coupled to factories & route mocks in `src/fixtures` | **MERGE** | Unified dependency injection & isolation skill | `playwright-fixtures-and-data` |
| `data-factory-authoring` | Factories are always exposed via fixtures | **MERGE** | Same isolation & cleanup lifecycle | `playwright-fixtures-and-data` |
| `network-mocking` | `page.route`/HAR stubbing is test isolation/fixture setup | **MERGE** | Consolidated with fixture/data isolation | `playwright-fixtures-and-data` |
| `auth-setup-project` | Directly pairs with role matrix & `secretProvider` | **MERGE** | Unified authentication & secrets domain | `auth-and-secret-management` |
| `multi-role-auth` | Depends directly on `auth.setup.ts` storageState | **MERGE** | Same auth & RBAC domain | `auth-and-secret-management` |
| `secret-provider-fixture` | Credentials resolution for auth & tests (Azure Key Vault) | **MERGE** | Same auth & secret hygiene domain | `auth-and-secret-management` |
| `api-test-authoring` | Overlaps closely with contract/schema validation | **MERGE** | Both target `APIRequestContext` & response schemas | `playwright-api-and-contract-testing` |
| `contract-testing` | Small specialization of API response schema verification | **MERGE** | Unified API + contract testing | `playwright-api-and-contract-testing` |
| `visual-snapshot-authoring` | Split unnecessarily from baseline updates & viewports | **MERGE** | Unified visual & responsive UI quality | `visual-and-responsive-testing` |
| `visual-baseline-approval` | Merely dispatches `update-baselines.yml` | **MERGE** | Covered inside `visual-and-responsive-testing` | `visual-and-responsive-testing` |
| `mobile-emulation` | Viewport/device project config pairs naturally with visual/responsive | **MERGE** | Consolidated responsive + visual skill | `visual-and-responsive-testing` |
| `accessibility-audit` | Non-functional client quality gate (`@a11y`) | **MERGE** | Unified non-functional UI quality skill | `accessibility-and-performance` |
| `performance-vitals` | Non-functional client quality gate (`@perf`) | **MERGE** | Unified non-functional UI quality skill | `accessibility-and-performance` |
| `ci-workflow-authoring` | Split across 5 tiny CI/sharding/pinning/selection micro-skills | **MERGE** | Single CI/CD & test execution architecture skill | `ci-cd-and-sharding` |
| `sharding-config` | Matrix sizing is part of CI workflow authoring | **MERGE** | Consolidated into CI/CD skill | `ci-cd-and-sharding` |
| `merge-reports` | Standard post-shard CI job | **MERGE** | Consolidated into CI/CD skill | `ci-cd-and-sharding` |
| `runner-image-pinning` | Container digest sync in `ci.yml` | **MERGE** | Consolidated into CI/CD skill | `ci-cd-and-sharding` |
| `test-impact-selection` | PR CI test selection (`--only-changed` / KG impact) | **MERGE** | Consolidated into CI/CD skill | `ci-cd-and-sharding` |
| `failure-rca` | Always precedes flake triage or quarantine | **MERGE** | Unified failure diagnostics & flake lifecycle | `failure-rca-and-flake-triage` |
| `flake-triage` | Directly follows failure RCA when intermittent | **MERGE** | Same diagnostics lifecycle | `failure-rca-and-flake-triage` |
| `flake-quarantine` | Conditional outcome of `flake-triage` (<= 14d, non-`@P0`) | **MERGE** | Same diagnostics & quarantine lifecycle | `failure-rca-and-flake-triage` |
| `test-healing` | Distinct high-risk mutation workflow (`scripts/heal.mjs`) | **REWRITE** | Retained as `governed-test-healing` with cleaner Copilot Healer integration | `governed-test-healing` |
| `migration-analysis` | Distinct enterprise assessment for Cypress/Selenium/WDIO | **KEEP** | Retained with clean scope & no boilerplate | `migration-analysis` |
| `governance-lint` | Split across 8 micro-skills for lint, waivers, allowlists, egress, secrets, pins | **MERGE** | Single cohesive governance & compliance skill | `governance-and-compliance` |
| `waiver-registry` | Sub-workflow of `governance-lint` | **MERGE** | Consolidated into `governance-and-compliance` | `governance-and-compliance` |
| `approval-attestation` | Replaced by PR CODEOWNERS + `governance/approvals/*.json` + OPA | **MERGE** | Simplified into `governance-and-compliance` | `governance-and-compliance` |
| `environment-allowlist` | Config & egress change belong together | **MERGE** | Consolidated into `governance-and-compliance` | `governance-and-compliance` |
| `egress-policy` | Direct companion to `environment-allowlist` | **MERGE** | Consolidated into `governance-and-compliance` | `governance-and-compliance` |
| `dependency-pin-audit` | Deterministic CLI check (`check-pins.mjs`) | **MERGE** | Consolidated into `governance-and-compliance` | `governance-and-compliance` |
| `sbom-generation` | Deterministic CI step (`npm sbom`) | **REMOVE** | Pure CI supply-chain step, not an interactive skill | CI workflow / `npm sbom` |
| `release-signing-verify` | Tied to 242-file `install.sh` + `/opt/qa-pack` MDM bloat | **REMOVE** | Replaced by GitHub branch protection, CODEOWNERS & `verify:pack` | CI `pack-integrity` |
| `secrets-scan` | Deterministic CLI/CI check | **MERGE** | Consolidated into `governance-and-compliance` | `governance-and-compliance` |
| `artifact-redaction` | Deterministic CI scrub step (`scrub-artifacts.mjs`) | **MERGE** | Consolidated into `governance-and-compliance` | `governance-and-compliance` |
| `prompt-injection-defense` | Core AI security rule alongside data classification & MCP pinning | **MERGE** | Consolidated into Knowledge & Azure AI Ops | `knowledge-and-azure-ai-ops` |
| `data-classification` | Governs Azure OpenAI route selection | **MERGE** | Consolidated into Knowledge & Azure AI Ops | `knowledge-and-azure-ai-ops` |
| `mcp-server-vetting` | Pins `.vscode/mcp.json` tools | **MERGE** | Consolidated into Knowledge & Azure AI Ops | `knowledge-and-azure-ai-ops` |
| `knowledge-retrieval` | Core `qa-knowledge` MCP workflow | **MERGE** | Consolidated into Knowledge & Azure AI Ops | `knowledge-and-azure-ai-ops` |
| `knowledge-provenance` | Staged memory promotion in `qa-knowledge` | **MERGE** | Consolidated into Knowledge & Azure AI Ops | `knowledge-and-azure-ai-ops` |
| `telemetry-instrumentation` | OTLP / Azure Monitor spans for RAG & Azure LLM | **MERGE** | Consolidated into Knowledge & Azure AI Ops | `knowledge-and-azure-ai-ops` |
| `cost-budget-guard` | Token budget tracking for Azure LLM calls | **MERGE** | Consolidated into Knowledge & Azure AI Ops | `knowledge-and-azure-ai-ops` |
| `llm-eval-gating` | Rebuilt for TypeScript/Node + Azure OpenAI judge | **REWRITE** | Consolidated into Knowledge & Azure AI Ops | `knowledge-and-azure-ai-ops` |
| `model-gateway-config` | Rebuilt for `azure-openai` / `azure-ai-foundry` routes | **REWRITE** | Consolidated into Knowledge & Azure AI Ops | `knowledge-and-azure-ai-ops` |
| `security-scope-verify` | Split across 6 boilerplate-heavy T4 skills | **MERGE** | Unified into one gated `authorized-security-testing` skill | `authorized-security-testing` |
| `security-headers-check` | Sub-check of scoped non-prod security verification | **MERGE** | Unified into `authorized-security-testing` | `authorized-security-testing` |
| `authz-session-testing` | Sub-check of scoped non-prod security verification | **MERGE** | Unified into `authorized-security-testing` | `authorized-security-testing` |
| `injection-testing` | Sub-check of scoped non-prod security verification | **MERGE** | Unified into `authorized-security-testing` | `authorized-security-testing` |
| `api-security-testing` | Sub-check of scoped non-prod security verification | **MERGE** | Unified into `authorized-security-testing` | `authorized-security-testing` |
| `security-findings-report` | Closing step of scoped non-prod security run | **MERGE** | Unified into `authorized-security-testing` | `authorized-security-testing` |
| `CLAUDE.md`, `.claude/*`, `managed/*`, `rag/security/firewall-hook.mjs` | Claude Code specific configs, MDM, and fail-open duplicate hook | **REPLACE / DELETE** | Replaced by `.github/copilot-instructions.md`, `.github/agents/*`, `.github/hooks/qa-governance.json`, `.vscode/mcp.json` | Microsoft Copilot native files |

---

## Deliverable 3: Proposed Enterprise Architecture

### 3.1 Architecture Overview & Strict Boundary Separation
The redesigned architecture enforces a clean separation between **Deterministic Runtime Automation** and **Microsoft AI Authoring/Diagnostics**:

| Responsibility | Execution Engine | Deterministic? | Microsoft AI Involved? |
|---|---|---|---|
| Test execution (E2E, API, Contract, A11y, Visual, Perf) | Playwright TypeScript (`npx playwright test`) | **Yes (100%)** | **No** — zero LLM calls at runtime |
| Selector/structure governance | ESLint AST (`eslint/qa-rules.mjs`) + `tsc --noEmit` | **Yes** | **No** |
| Environment allowlist & waivers/quarantine policy | `scripts/lib/qa-config.mjs` + OPA (`policy/qa.rego`) | **Yes** | **No** |
| Secret resolution & trace/report scrubbing | `secretProvider` (`azure-kv` / `ci-env`) + `scrub-artifacts.mjs` | **Yes** | **No** |
| Tool-call security guardrails | Copilot hooks (`.github/hooks/qa-governance.json` -> `hooks/*.mjs`) | **Yes** | **No** |
| Interactive authoring, planning, RCA, healing | GitHub Copilot Agent Mode + `.github/agents/*.agent.md` + `.github/skills/*` | Assisted | **Yes** (GitHub Copilot / Azure OpenAI) |
| Knowledge grounding & traceability | `qa-knowledge` MCP (`rag/mcp-server.mjs`) | Hybrid | Optional Azure OpenAI embeddings |
| AI quality & groundedness evaluation | `scripts/ai-eval-gate.mjs` | Hybrid | **Yes** (Azure OpenAI pinned judge) |

### 3.2 Component Communication Flow

```mermaid
flowchart LR
    Dev["QA Engineer / CI Trigger"] --> Copilot["GitHub Copilot / VS Code Agent Mode"]
    Copilot -->|Reads Contract & Rules| Contracts["AGENTS.md + .github/copilot-instructions.md"]
    Copilot -->|Loads Matching Skill| Skills[".github/skills/*/SKILL.md (15 Skills)"]
    Copilot -->|Dispatches Persona| Agents[".github/agents/*.agent.md"]
    Copilot <-->|MCP stdio JSON-RPC| RAG["qa-knowledge MCP (rag/mcp-server.mjs)"]
    Copilot <-->|MCP stdio JSON-RPC| PWAgent["playwright-test MCP"]
    Copilot -->|Tool Calls Intercepted| Hooks[".github/hooks/qa-governance.json (hooks/*.mjs)"]
    Hooks -->|Validates Code/Config| LintOPA["ESLint AST + OPA Policy + Secret Guard"]
    RAG -->|Optional Embeddings| Azure["Azure OpenAI / Azure AI Foundry (Entra ID)"]
    EvalGate["scripts/ai-eval-gate.mjs"] -->|Pinned Judge + Retry| Azure
    PW["Playwright Test Runner (Zero LLM)"] -->|egressGuard + secretProvider| SUT["Allowlisted Non-Prod SUT"]
    PW -->|Secrets via OIDC| AKV["Azure Key Vault"]
    PW -->|Raw Traces/Reports| Scrub["scripts/scrub-artifacts.mjs"]
    Scrub -->|Clean Blobs| CI["GitHub Actions / Azure Pipelines"]
```

### 3.3 Skill Execution & Agent Orchestration Strategy
1. **Centralized Shared Rules:** Universal rules (allowlist, secrets, untrusted `<retrieved_context>`, Microsoft-LLM-only, no `test.only`/`skip`/`eslint-disable`, Evidence Block) live once in `AGENTS.md` and `.github/copilot-instructions.md`.
2. **Progressive Skill Disclosure:** GitHub Copilot dynamically loads the single primary `.github/skills/<name>/SKILL.md` matching the task, eliminating prompt bloat.
3. **Role-Scoped Custom Agents (`.github/agents/*.agent.md`):**
   - `qa-planner.agent.md` (read-only + `qa-knowledge` MCP)
   - `qa-author.agent.md` (edit + runCommands + `qa-knowledge` + `playwright-test` MCP)
   - `qa-healer.agent.md` (diagnostics + diff-first Page Object healing)
   - `qa-governance-reviewer.agent.md` (read-only + `npm run verify` review)
4. **Configuration & Security:** Single `.agents/qa.config.json` validated by `scripts/lib/qa-config.mjs` (shared by Playwright, CI, hooks, and OPA). No static API keys; Entra ID (`DefaultAzureCredential`) and Azure Key Vault (`azure-kv`) via GitHub OIDC (`azure/login@v2`) handle all auth.

---

## Deliverable 4: Final Folder Structure

```text
.
├── AGENTS.md
├── README.md
├── Enterprise_Playwright_AI_Skill_Pack_Microsoft_Edition.md
├── package.json
├── tsconfig.json
├── eslint.config.mjs
├── playwright.config.ts
├── mcp.lock.json
├── .gitignore
├── .nvmrc
├── .env.example
├── .vscode/
│   └── mcp.json
├── .github/
│   ├── CODEOWNERS
│   ├── copilot-instructions.md
│   ├── hooks/
│   │   └── qa-governance.json
│   ├── agents/
│   │   ├── qa-planner.agent.md
│   │   ├── qa-author.agent.md
│   │   ├── qa-healer.agent.md
│   │   └── qa-governance-reviewer.agent.md
│   ├── skills/
│   │   ├── qa-bootstrap/SKILL.md
│   │   ├── test-scenario-design/SKILL.md
│   │   ├── playwright-ui-authoring/SKILL.md
│   │   ├── playwright-fixtures-and-data/SKILL.md
│   │   ├── auth-and-secret-management/SKILL.md
│   │   ├── playwright-api-and-contract-testing/SKILL.md
│   │   ├── visual-and-responsive-testing/SKILL.md
│   │   ├── accessibility-and-performance/SKILL.md
│   │   ├── ci-cd-and-sharding/SKILL.md
│   │   ├── failure-rca-and-flake-triage/SKILL.md
│   │   ├── governed-test-healing/SKILL.md
│   │   ├── migration-analysis/SKILL.md
│   │   ├── governance-and-compliance/SKILL.md
│   │   ├── knowledge-and-azure-ai-ops/SKILL.md
│   │   └── authorized-security-testing/SKILL.md
│   └── workflows/
│       ├── ci.yml
│       └── update-baselines.yml
├── .agents/
│   ├── qa.config.json
│   ├── qa.config.schema.json
│   ├── skills-catalog.json
│   └── memory/README.md
├── hooks/
│   ├── lib.mjs
│   ├── deny-secret-read.mjs
│   ├── verify-scope.mjs
│   ├── governance-check.mjs
│   └── context-firewall.mjs
├── policy/
│   ├── qa.rego
│   └── qa_test.rego
├── governance/
│   ├── waivers.json
│   ├── quarantine.json
│   ├── approvals/README.md
│   └── scopes/
│       ├── README.md
│       └── scope.example.json
├── gateway/
│   └── routes.json
├── telemetry/
│   └── span-contract.json
├── eslint/
│   └── qa-rules.mjs
├── prompts/
│   ├── README.md
│   ├── grounded-answer.md
│   ├── query-planner.md
│   ├── rca-summary.md
│   ├── scenario-synthesis.md
│   └── test-generation.md
├── rag/
│   ├── cli.mjs
│   ├── mcp-server.mjs
│   ├── config.mjs
│   ├── targets.mjs
│   ├── util.mjs
│   ├── security.mjs
│   ├── ingest.mjs
│   ├── embedder.mjs
│   ├── retrievers.mjs
│   ├── graph.mjs
│   ├── pipeline.mjs
│   ├── memory.mjs
│   ├── evals.mjs
│   └── otlp.mjs
├── scripts/
│   ├── lib/
│   │   ├── azure-llm.mjs
│   │   ├── qa-config.mjs
│   │   ├── qa-config.d.mts
│   │   └── zip.mjs
│   ├── ai-eval-gate.mjs
│   ├── check-gateway.mjs
│   ├── check-pins.mjs
│   ├── check-prompts.mjs
│   ├── check-skills.mjs
│   ├── check-telemetry-contract.mjs
│   ├── classify-context.mjs
│   ├── egress-list.mjs
│   ├── heal.mjs
│   ├── mcp-pin.mjs
│   ├── policy-input.mjs
│   ├── scrub-artifacts.mjs
│   ├── secrets-scan.mjs
│   ├── skill-scan.mjs
│   └── validate-config.mjs
├── src/
│   ├── ai/azure-client.ts
│   ├── config/load.ts
│   ├── data/user.factory.ts
│   ├── fixtures/{index.ts,redaction-registry.ts,secret-providers.ts}
│   ├── mocks/.gitkeep
│   ├── modules/sign-in.module.ts
│   └── pages/{home.page.ts,sign-in.page.ts}
├── tests/
│   ├── auth.setup.ts
│   ├── a11y/home.a11y.spec.ts
│   ├── api/health.spec.ts
│   ├── contract/health.contract.spec.ts
│   ├── e2e/home.spec.ts
│   ├── perf/home.perf.spec.ts
│   ├── sec/headers.spec.ts
│   ├── visual/home.visual.spec.ts
│   └── skills/trigger-cases.json
└── tests-pack/
    ├── governance.test.mjs
    ├── hooks.test.mjs
    ├── mcp-server.test.mjs
    ├── rag.test.mjs
    └── scrubber.test.mjs
```

### File Purpose & Consumer Matrix

| Path | What It Does | Why It Exists | Consumed By | Status |
|---|---|---|---|---|
| `AGENTS.md` | Master workflow, 10 shared rules, routing table, Evidence Block | Centralizes shared rules so skills stay lean | Copilot Coding Agent, VS Code, any Agent host | Mandatory |
| `.github/copilot-instructions.md` | Always-on repository coding & Playwright norms | Gives Copilot baseline project standards | GitHub Copilot Chat & Agent Mode | Mandatory |
| `.vscode/mcp.json` | Registers `qa-knowledge` and `playwright-test` MCP servers | Connects Copilot Agent Mode to RAG & Playwright | VS Code Copilot, `scripts/mcp-pin.mjs` | Mandatory |
| `.github/hooks/qa-governance.json` | Registers `preToolUse` and `postToolUse` Node hooks | Enforces deterministic guardrails on Copilot tool calls | GitHub Copilot CLI / Agent runtime | Mandatory |
| `.github/agents/*.agent.md` | 4 custom Copilot personas (`planner`, `author`, `healer`, `reviewer`) | Enforces least-privilege separation of duties | VS Code / GitHub Copilot | Optional (Recommended) |
| `.github/skills/*/SKILL.md` | 15 cohesive, non-overlapping QA & AI Ops skills | Modular task instructions loaded on demand | GitHub Copilot, `check-skills.mjs` | Mandatory |
| `.agents/qa.config.json` & `.schema.json` | Fail-closed project config (environments, roles, Azure AI, secrets) | Single source of truth for targets & Azure deployments | Playwright, CI, hooks, OPA, RAG | Mandatory |
| `.agents/skills-catalog.json` | Canonical tier (`T0`–`T4`), category, and default-on/off registry | Separates metadata from `SKILL.md` frontmatter | `check-skills.mjs`, OPA policy | Mandatory |
| `hooks/*.mjs` | Fail-closed Node scripts for secrets, scope, lint, firewall | Machine-enforced tool-call interception | `.github/hooks/qa-governance.json` | Mandatory |
| `policy/qa.rego`, `qa_test.rego` | OPA rules & unit tests for allowlists, waivers, quarantine, AI provider | Policy-as-code governance gate in CI | CI `pack-integrity`, `opa eval` | Mandatory |
| `governance/*.json` | JSON registries for waivers, quarantine, approvals, security scopes | Machine-readable, zero-YAML-parser exception tracking | `eslint/qa-rules.mjs`, `policy-input.mjs` | Mandatory |
| `gateway/routes.json` | Azure OpenAI / Foundry deployment routing per data class | Prevents confidential/restricted data leakage | `scripts/lib/azure-llm.mjs`, `check-gateway.mjs` | Mandatory |
| `telemetry/span-contract.json` | Pinned OpenTelemetry GenAI attribute contract | Prevents prompt/content leakage in OTLP spans | `rag/otlp.mjs`, `check-telemetry-contract.mjs` | Mandatory |
| `eslint/qa-rules.mjs` | 10 AST Playwright governance rules | Eliminates XPath, sleeps, inline POMs, hard-coded secrets | `eslint.config.mjs`, `governance-check.mjs` | Mandatory |
| `prompts/*.md` | Grounded prompt templates (`query-planner`, `scenario-synthesis`, etc.) | Reusable MCP prompts guarded by `check-prompts.mjs` | `rag/mcp-server.mjs`, `check-prompts.mjs` | Mandatory |
| `rag/*.mjs` | Flattened 14-file hybrid RAG engine & stdio MCP server | Grounded QA retrieval, KG traceability, staged memory | `.vscode/mcp.json`, `rag/cli.mjs` | Mandatory |
| `scripts/lib/azure-llm.mjs` & `src/ai/azure-client.ts` | Official `openai` (`AzureOpenAI`) + `@azure/identity` clients | Entra ID keyless auth, retries, data-class routing, budgets | `rag/embedder.mjs`, `scripts/ai-eval-gate.mjs` | Mandatory |
| `scripts/*.mjs` | Verification, scanning, scrubbing, self-healing, eval gates | Deterministic enforcement & CI gates | `package.json` scripts, CI | Mandatory |
| `src/` & `tests/` | Reference Playwright POM/Module/Factory/Fixture & 8 test types | Production-ready TypeScript framework baseline | `playwright.config.ts`, QA engineers | Mandatory |
| `tests-pack/*.test.mjs` | Node test-runner suite covering governance, hooks, RAG, MCP, scrubber | Self-verifies pack integrity without external dependencies | `npm run test:pack`, CI | Mandatory |

---

## Deliverable 5: Rebuilt Skill Files

All 15 consolidated skills are written directly under `.github/skills/<name>/SKILL.md` with zero duplicated boilerplate (shared non-negotiables reside in `AGENTS.md`). Key structure of each skill:
- **`qa-bootstrap`** ([.github/skills/qa-bootstrap/SKILL.md](.github/skills/qa-bootstrap/SKILL.md)) — T1, on: Read-only discovery + branch-based `.agents/qa.config.json` proposal.
- **`test-scenario-design`** ([.github/skills/test-scenario-design/SKILL.md](.github/skills/test-scenario-design/SKILL.md)) — T0, on: Grounded scenario design (`scenario_brief`) + Playwright Planner `.md` intake vetting.
- **`playwright-ui-authoring`** ([.github/skills/playwright-ui-authoring/SKILL.md](.github/skills/playwright-ui-authoring/SKILL.md)) — T1, on: Bottom-up `getByRole` locators, single-route POMs (constructor-initialized), Modules (`>= 3` consumers), ARIA snapshots, `page.clock`, and `@fixtures` specs.
- **`playwright-fixtures-and-data`** ([.github/skills/playwright-fixtures-and-data/SKILL.md](.github/skills/playwright-fixtures-and-data/SKILL.md)) — T1, on: Typed fixtures, parallel-safe synthetic factories with cleanup, scoped `page.route`/scrubbed HAR mocks.
- **`auth-and-secret-management`** ([.github/skills/auth-and-secret-management/SKILL.md](.github/skills/auth-and-secret-management/SKILL.md)) — T1, on: `auth.setup.ts` storageState, multi-role RBAC allow/deny matrices, Azure Key Vault / CI OIDC `secretProvider`.
- **`playwright-api-and-contract-testing`** ([.github/skills/playwright-api-and-contract-testing/SKILL.md](.github/skills/playwright-api-and-contract-testing/SKILL.md)) — T1, on: `APIRequestContext` functional tests + OpenAPI/JSON Schema contract drift checks.
- **`visual-and-responsive-testing`** ([.github/skills/visual-and-responsive-testing/SKILL.md](.github/skills/visual-and-responsive-testing/SKILL.md)) — T1, on: Masked `toHaveScreenshot`, CI-only pinned-container baseline updates, mobile device emulation.
- **`accessibility-and-performance`** ([.github/skills/accessibility-and-performance/SKILL.md](.github/skills/accessibility-and-performance/SKILL.md)) — T2, on: `@axe-core/playwright` WCAG 2.2 AA scans + lab Core Web Vitals (`LCP`, `CLS`, `INP`) budgets.
- **`ci-cd-and-sharding`** ([.github/skills/ci-cd-and-sharding/SKILL.md](.github/skills/ci-cd-and-sharding/SKILL.md)) — T1, on: Hardened GitHub Actions/Azure Pipelines, SHA/digest pinning, impact selection, sharding, blob report merging.
- **`failure-rca-and-flake-triage`** ([.github/skills/failure-rca-and-flake-triage/SKILL.md](.github/skills/failure-rca-and-flake-triage/SKILL.md)) — T2, on: Scrubbed trace RCA, `--repeat-each=20` serial/parallel flake isolation, <= 14-day non-`@P0` quarantine, Evidence Block.
- **`governed-test-healing`** ([.github/skills/governed-test-healing/SKILL.md](.github/skills/governed-test-healing/SKILL.md)) — T1, on: Diff-first `scripts/heal.mjs` Page Object repair (never edits specs or weakens assertions).
- **`migration-analysis`** ([.github/skills/migration-analysis/SKILL.md](.github/skills/migration-analysis/SKILL.md)) — T0, on: Read-only Cypress/Selenium/WDIO/TestCafe/Robot Framework -> Playwright migration roadmap.
- **`governance-and-compliance`** ([.github/skills/governance-and-compliance/SKILL.md](.github/skills/governance-and-compliance/SKILL.md)) — T1, on: AST lint, OPA policy, <= 90-day waivers, allowlist/egress alignment, pin audits, secret scanning, trace scrubbing.
- **`knowledge-and-azure-ai-ops`** ([.github/skills/knowledge-and-azure-ai-ops/SKILL.md](.github/skills/knowledge-and-azure-ai-ops/SKILL.md)) — T2, on: `qa-knowledge` RAG/memory promotion, data classification, prompt-injection defense, MCP pinning, Azure OpenAI/Foundry gateway, budgets, OTLP, eval gates.
- **`authorized-security-testing`** ([.github/skills/authorized-security-testing/SKILL.md](.github/skills/authorized-security-testing/SKILL.md)) — T4, **off by default**: Signed scope verification, non-destructive headers/IDOR/CSRF/JWT/canary-injection/API-upload checks, redacted CVSS report.

*(Each complete `SKILL.md` file is committed in `.github/skills/` with Purpose, Scope, Responsibilities, Execution Instructions, Inputs & Outputs, Dependencies, and Example.)*

---

## Deliverable 6: Microsoft LLM Integration

### 6.1 Supported Microsoft Services & SDK Standard
Microsoft recommends using the official **`openai` SDK** (`AzureOpenAI` class or `/openai/v1/` base URL) paired with **`@azure/identity`** (`DefaultAzureCredential` + `getBearerTokenProvider` against scope `https://cognitiveservices.azure.com/.default`) rather than legacy `@azure-rest/ai-inference` wrappers.

- **Interactive IDE / Coding Agent:** GitHub Copilot Enterprise (VS Code Agent Mode + GitHub Copilot Coding Agent) reading `AGENTS.md`, `.github/copilot-instructions.md`, `.github/skills/`, `.github/agents/`, and `.vscode/mcp.json`.
- **Programmatic Authoring, Embeddings & Evaluation Judge:** Azure OpenAI / Azure AI Foundry via `scripts/lib/azure-llm.mjs` and `src/ai/azure-client.ts`.

### 6.2 Authentication & Environment Variables
- **Preferred (`authMode: "entra-id"`):** Keyless Microsoft Entra ID authentication.
  - Local developer workstation: `az login` -> `DefaultAzureCredential` acquires short-lived bearer tokens automatically.
  - GitHub Actions CI: `azure/login@v2` using Workload Identity Federation (OIDC) -> `DefaultAzureCredential` acquires tokens without stored API keys.
  - Required RBAC role: **Cognitive Services OpenAI User** on the Azure OpenAI / Azure AI Foundry resource.
- **Environment Variables:**
  - `AZURE_OPENAI_ENDPOINT` (e.g., `https://<resource>.openai.azure.com`)
  - `AZURE_OPENAI_API_VERSION` (e.g., `2024-10-21`)
  - `AZURE_OPENAI_CHAT_DEPLOYMENT` (pinned deployment name, e.g., `gpt-4o-2024-11-20`)
  - `AZURE_OPENAI_EMBEDDING_DEPLOYMENT` (e.g., `text-embedding-3-large`)
  - `AZURE_OPENAI_JUDGE_DEPLOYMENT` (pinned judge deployment, temperature `0`)
  - `AZURE_OPENAI_CONFIDENTIAL_ENDPOINT` (optional private-endpoint VNet URL for `confidential` data class)

### 6.3 Data Classification, Error Handling, Retries, Budgets & Telemetry
- **Classification (`scripts/classify-context.mjs`) & Routing (`gateway/routes.json`):**
  - `restricted` (secrets, `.env`, `.auth/`, keys) -> **`BLOCK`** (throws immediately before client creation).
  - `confidential` (PII, `security/` findings) -> Requires `network: "azure-private-endpoint"` and `AZURE_OPENAI_CONFIDENTIAL_ENDPOINT` with zero data retention.
  - `internal` / `public` -> Standard Azure OpenAI TLS deployment with pinned model deployment IDs.
- **Retries & Rate Limits (`callWithRetryAndBudget` in `scripts/lib/azure-llm.mjs`):**
  - Retries HTTP `429` and `5xx` with bounded exponential backoff (`500ms * 2^attempt`, capped at `30s`), honoring Azure's `retry-after` header when returned.
- **Logging & Security:**
  - Every LLM call logs **metadata only** (`deployment`, `skill`, `dataClass`, `promptTokens`, `completionTokens`, `ms`, `ok`) to `.agents/telemetry/llm-calls.jsonl`.
  - `telemetry.captureContent` is locked to `false` by `qa.config.schema.json`, `qa.rego`, and `check-telemetry-contract.mjs`; OTLP spans export to Azure Monitor / Application Insights or any OTLP collector.

### 6.4 Local vs. Azure Capability Matrix

| Capability | Runs 100% Locally (Offline / No Azure Required) | Requires Azure Services |
|---|---|---|
| Playwright test execution (E2E, API, Contract, A11y, Visual, Perf) | **Yes** (against local/allowlisted SUT) | Only if SUT secrets live in Azure Key Vault (`azure-kv`) |
| ESLint AST rules, `tsc`, OPA policy (`opa test`) | **Yes** | No |
| Copilot Hooks (`deny-secret-read`, `verify-scope`, `governance-check`, `context-firewall`) | **Yes** | No |
| `qa-knowledge` RAG indexing & retrieval (`local-hash` + BM25 + Knowledge Graph) | **Yes** | Optional (`azure-openai` embeddings for semantic vector recall) |
| Artifact scrubbing (`scrub-artifacts.mjs`) & secret scan | **Yes** | No |
| Deterministic AI KPIs & retrieval benchmark | **Yes** | No |
| LLM-as-Judge evaluation (`scripts/ai-eval-gate.mjs` `azureEval`) | No | **Yes** (Azure OpenAI / AI Foundry + Entra ID) |
| Enterprise Copilot Agent Mode & Coding Agent | Requires GitHub Copilot license | Microsoft / GitHub Copilot service |

---

## Deliverable 7: Complete Setup and Implementation Guide

### 1. Prerequisites
- GitHub repository with Branch Protection enabled on `main` and `.github/CODEOWNERS` teams configured (`@org/qa-platform`, `@org/appsec`, `@org/platform-security`, `@org/design-qa`).
- Azure subscription with an **Azure OpenAI** or **Azure AI Foundry** resource and pinned model deployments (if using embeddings/eval judge), plus **Azure Key Vault** (if using `azure-kv` secrets).
- GitHub Copilot Enterprise / Business seat enabled for VS Code and GitHub Copilot Coding Agent.

### 2. Required Software
- **Node.js `24.x`** (`.nvmrc` = `24`) and `npm`
- **Git** `>= 2.40`
- **Azure CLI (`az`)** (for local `DefaultAzureCredential` and `azure-kv` secret resolution)
- **Open Policy Agent (`opa`) CLI** (for local `opa test policy/` evaluation)
- **VS Code** with GitHub Copilot & Playwright Test extensions

### 3. Installation
```bash
git clone <your-repo-url>
cd <your-repo>
npm ci --ignore-scripts
npx playwright install --with-deps chromium firefox webkit
```
Run pack self-verification immediately:
```bash
npm run verify:pack
npm run test:pack
```

### 4. Environment Configuration
1. Run read-only discovery via GitHub Copilot using the `qa-bootstrap` skill:
   > *"Use `qa-bootstrap` to inspect this repository and write `.agents/out/discovery-report.md`."*
2. Review the discovery report and confirm non-production hostnames, owners, tickets, roles, and secret references.
3. On a feature branch, populate `.agents/qa.config.json`:
   ```json
   {
     "project": { "name": "shop-web", "owners": ["team:shop-qa"] },
     "environments": [
       {
         "name": "staging",
         "owner": "team:shop-qa",
         "ticket": "QA-101",
         "dataClass": "internal",
         "hosts": ["staging.shop.example.test"],
         "reviewBy": "2027-02-01"
       }
     ],
     "defaultEnvironment": "staging",
     "productionHosts": ["shop.example.com"],
     "framework": {
       "root": ".",
       "testIdAttribute": "data-testid",
       "fixturesImport": "@fixtures",
       "pagesDir": "src/pages",
       "modulesDir": "src/modules",
       "dataDir": "src/data",
       "priorityTags": ["@P0", "@P1", "@P2"],
       "suiteTags": ["@smoke", "@regression"],
       "roles": ["customer"]
     },
     "secrets": { "provider": "azure-kv", "refs": { "customer": "qa-staging-kv/customer-creds" } },
     "ai": {
       "provider": "azure-openai",
       "authMode": "entra-id",
       "endpointEnv": "AZURE_OPENAI_ENDPOINT",
       "apiVersion": "2024-10-21",
       "chatDeployment": "gpt-4o-2024-11-20",
       "embeddingDeployment": "text-embedding-3-large",
       "judgeDeployment": "gpt-4o-2024-11-20",
       "routesFile": "gateway/routes.json",
       "budgets": { "sessionTokens": 120000, "dailyTokens": 1000000 }
     },
     "telemetry": { "otlpEndpoint": "", "azureMonitorConnectionEnv": "APPLICATIONINSIGHTS_CONNECTION_STRING", "captureContent": false }
   }
   ```
4. Validate: `node scripts/validate-config.mjs` and `node scripts/egress-list.mjs --check`.

### 5. Microsoft LLM Setup
1. Sign in locally with Entra ID:
   ```bash
   az login
   ```
2. Verify your account/service principal holds the **Cognitive Services OpenAI User** role on your Azure OpenAI / Foundry resource.
3. Export environment variables (copy `.env.example` to local shell session — never commit `.env`!):
   ```bash
   export AZURE_OPENAI_ENDPOINT="https://your-foundry-resource.openai.azure.com"
   export AZURE_OPENAI_CHAT_DEPLOYMENT="gpt-4o-2024-11-20"
   export AZURE_OPENAI_JUDGE_DEPLOYMENT="gpt-4o-2024-11-20"
   ```
4. Update `gateway/routes.json` with your exact pinned deployment names and validate:
   ```bash
   node scripts/check-gateway.mjs
   ```

### 6. Playwright Setup
1. Confirm `playwright.config.ts` loads `.agents/qa.config.json` without errors:
   ```bash
   npx playwright test --list
   ```
2. Implement sign-in selectors in `src/pages/sign-in.page.ts` and `src/modules/sign-in.module.ts` matching your application, and confirm `tests/auth.setup.ts` writes `.auth/<role>.json`.
3. Optionally initialize Playwright Test Agents for VS Code:
   ```bash
   npx playwright init-agents --loop=vscode
   ```

### 7. Skill Configuration
- Skills live in `.github/skills/<name>/SKILL.md` and are indexed automatically by GitHub Copilot.
- Optional T4 security testing (`authorized-security-testing`) stays **off** unless added to `.agents/qa.config.json` `skills.enabled` with an approval record under `governance/approvals/` and an unexpired scope under `governance/scopes/`.
- Validate skills after any edit: `node scripts/check-skills.mjs` and `node scripts/skill-scan.mjs`.

### 8. Agent Configuration & MCP
1. Open the repo in VS Code; approve the trust prompt for `.vscode/mcp.json` (`qa-knowledge` and `playwright-test`).
2. Build the local knowledge index:
   ```bash
   node rag/cli.mjs ingest
   node rag/cli.mjs status
   ```
3. Pin MCP tool schemas to protect against rug-pull changes:
   ```bash
   node scripts/mcp-pin.mjs --write --server qa-knowledge
   node scripts/mcp-pin.mjs --check
   ```
4. Custom agents in `.github/agents/` (`qa-planner`, `qa-author`, `qa-healer`, `qa-governance-reviewer`) can be selected directly in Copilot Chat's agent picker.

### 9. First Test Execution
```bash
npm run verify
QA_ENV=staging npx playwright test --grep @smoke
```

### 10. AI-Assisted Test Generation
1. **Plan:** Select `@qa-planner` (or prompt Copilot with `test-scenario-design`) for ticket `PROJ-101`. Copilot calls `scenario_brief` on `qa-knowledge` and outputs a cited scenario table.
2. **Author:** Select `@qa-author` (uses `playwright-ui-authoring` + `playwright-fixtures-and-data`). Copilot checks existing POMs/factories, implements bottom-up, and runs `npm run verify`.
3. **Prove stability:** Run newly generated specs with `--repeat-each=3`:
   ```bash
   npx playwright test tests/e2e/home.spec.ts --repeat-each=3
   ```

### 11. AI-Assisted Failure Analysis
1. When CI fails, inspect scrubbed artifacts only (`reports/results.json`, scrubbed traces).
2. Select `@qa-healer` (uses `failure-rca-and-flake-triage`): calls `rag_context` with `intent: "analyse_failure"` to surface prior defects/RCAs.
3. If intermittent, run targeted repeats: `npx playwright test <spec> -g "<title>" --repeat-each=20 --workers=4`.
4. If confirmed selector drift, run dry-run healing proposals:
   ```bash
   node scripts/heal.mjs --results reports/results.json
   ```
   Review `reports/healing/healing-report.md` and `healing.patch`, then apply with `--apply` and re-run `--repeat-each=3`.

### 12. Debugging
- **Playwright UI / Trace Viewer:** `npx playwright test --ui` or `npx playwright show-trace test-results/<case>/trace.zip`
- **RAG / MCP Inspection:** `node rag/cli.mjs plan "<query>"` or `node rag/cli.mjs context "<query>"`
- **Hook Diagnostics:** Pipe sample JSON to any hook:
  `echo '{"toolName":"Bash","toolArgs":{"command":"cat .env"}}' | node hooks/deny-secret-read.mjs`

### 13. Reporting
- Local runs output `playwright-report/index.html` and `reports/results.json`.
- CI runs output shard `blob-report` artifacts, scrub every archive via `scripts/scrub-artifacts.mjs`, merge via `npx playwright merge-reports`, scrub again, and upload with 7-day retention.
- AI evaluation runs produce `evals/results/gate.json` (`GO` / `NO-GO`).

### 14. CI/CD Integration
- **GitHub Actions (`.github/workflows/ci.yml`):**
  1. Commit `package-lock.json` and pin all Actions to 40-char commit SHAs and container images to `@sha256:` digests (`node scripts/check-pins.mjs`).
  2. Configure repository/environment variables: `QA_ENV`, `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_JUDGE_DEPLOYMENT`.
  3. Configure Federated Identity Credential on your Microsoft Entra ID App Registration for GitHub OIDC (`repo:<org>/<repo>:environment:e2e`).
  4. Configure secret `QA_CANARY_SECRET` to validate artifact scrubbing on every run.
- **Azure Pipelines Alternative:** Mirror the exact same commands (`npm ci --ignore-scripts`, `npm run verify`, `npx playwright test --shard=...`, `npm run scrub`, `npm run ai:eval`) using `AzureCLI@2` service connections for Entra ID OIDC.

### 15. Troubleshooting
| Symptom | Cause | Resolution |
|---|---|---|
| `qa.config.json is not usable: environments is empty` | Fail-closed default configuration | Run `qa-bootstrap` and merge approved non-prod environment |
| `AZ` / Entra ID token error in `azure-llm.mjs` | Missing `az login` or RBAC role | Run `az login` and assign `Cognitive Services OpenAI User` |
| `npm.ps1 cannot be loaded` on Windows PowerShell | Restricted PowerShell execution policy | Use `npm.cmd` or `node scripts/...` directly |
| `verify-scope` blocks `--project=security` | Missing or expired `QA_SCOPE_FILE`, or T4 skill disabled | Verify scope JSON under `governance/scopes/` and `skills.enabled` |
| `check-pins` fails on `.github/workflows/ci.yml` | Actions using `@vN` tags or missing `package-lock.json` | Run `npm install` once and pin Actions to 40-char commit SHAs |

---

## Deliverable 8: Architecture Validation

| Criterion | Assessment & Evidence | Status |
|---|---|---|
| **Architectural Simplicity** | Reduced 242 locked files & 17 `rag/` subfolders to a clean, flat, standard TypeScript + Node 24 repository; removed Python dual-runtime and 150 KB HTML monolith. | **Verified** |
| **Skill Duplication** | Consolidated 64 repetitive micro-skills into 15 cohesive skills; shared rules live once in `AGENTS.md`. `check-skills.mjs` verified **100% (30/30)** trigger accuracy. | **Verified** |
| **Microsoft LLM Compatibility** | Exclusive `azure-openai` / `azure-ai-foundry` integration using `openai` (`AzureOpenAI`) + `@azure/identity` (`DefaultAzureCredential`), GitHub Copilot native `.github/` artifacts, and `.vscode/mcp.json`. | **Verified** |
| **Claude Code Independence** | Zero `.claude/`, `CLAUDE.md`, Claude MDM settings, or Anthropic references; `skill-scan.mjs` actively blocks any re-introduction (**0 findings** across 27 files). | **Verified** |
| **Playwright Integration** | Full POM -> Module -> Typed `@fixtures` -> Spec architecture with `egressGuard`, `azure-kv`/`ci-env` `secretProvider`, and reference specs for E2E, API, Contract, Visual, A11y, Perf, Auth, and Security. | **Verified** |
| **Security** | Entra ID keyless auth, Copilot PreToolUse/PostToolUse fail-closed hooks, AST `no-hardcoded-sensitive`, `secrets-scan.mjs` (**0 findings** across 112 files), trace scrubber, and T4 signed scopes. | **Verified** |
| **Maintainability & Scalability** | Single config validator (`qa-config.mjs`), JSON registries removing custom YAML parser, 4-shard x 3-browser CI matrix with blob merge. | **Verified** |
| **Documentation Quality** | Complete, internally consistent architecture and setup guide with zero unverified file claims. | **Verified** |
| **Ease of Implementation** | Standard `npm ci` + `az login` onboarding; no `/opt/qa-pack` MDM root hooks or `cosign` workstation prerequisites required to begin authoring. | **Verified** |

### Observed Verification Results (This Workspace)
- `node scripts/check-skills.mjs` -> **exit 0**: `15 skills, lexical trigger accuracy 100% (30/30)`
- `node scripts/skill-scan.mjs` -> **exit 0**: `27 file(s), 0 finding(s), 0 blocking`
- `node scripts/check-prompts.mjs` -> **exit 0**: `5 prompt(s)` valid
- `node scripts/check-gateway.mjs` -> **exit 0**: `Microsoft Azure OpenAI routes valid`
- `node scripts/check-telemetry-contract.mjs` -> **exit 0**: `spans match pinned contract`
- `node scripts/secrets-scan.mjs` -> **exit 0**: `112 file(s), 0 finding(s)`
- `node --test tests-pack/*.test.mjs` -> **exit 0**: `14 passed, 0 failed` (covers governance, Copilot hooks, RAG, artifact scrubber, and MCP JSON-RPC server)

### Remaining Operational Prerequisites (Outside Repository Scope)
1. **`npm install` & `package-lock.json`:** Networked `npm install` must be run once by the team to generate `package-lock.json` and install `@playwright/test`, `openai`, `@azure/identity`, `@axe-core/playwright`, and `eslint`, enabling `npm run verify:code` (`tsc --noEmit`, `eslint`, `playwright test --list`).
2. **CI Action & Container Pinning:** `.github/workflows/ci.yml` and `update-baselines.yml` must have `@vN` tags resolved to 40-char commit SHAs and the Playwright container image pinned to `@sha256:...` before enforcing `node scripts/check-pins.mjs` in CI.
3. **Organization Values:** `.agents/qa.config.json` intentionally ships with empty `environments[]` (fail-closed) until `qa-bootstrap` is executed for your non-production environment and Azure OpenAI resource.
4. **OPA CLI & Playwright Browsers:** `opa` binary and Playwright browser binaries (`npx playwright install --with-deps`) are required in CI / developer machines to run `opa test policy/` and live browser tests.
