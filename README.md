# Enterprise Playwright AI Skill Pack (Microsoft Edition)

Enterprise-grade, Microsoft-LLM-exclusive Playwright QA automation framework and AI skill pack built for **GitHub Copilot**, **VS Code Copilot Agent Mode**, **Azure OpenAI**, and **Azure AI Foundry**.

> Full architecture assessment, skill rationalization matrix (64 -> 15 skills), Microsoft LLM integration specification, and setup guide: [Enterprise_Playwright_AI_Skill_Pack_Microsoft_Edition.md](./Enterprise_Playwright_AI_Skill_Pack_Microsoft_Edition.md).

## Key Guarantees
- **100% Microsoft Ecosystem:** Uses GitHub Copilot (`.github/copilot-instructions.md`, `.github/skills/`, `.github/agents/`, `.github/hooks/`), `.vscode/mcp.json`, Azure OpenAI / Azure AI Foundry (`openai` + `@azure/identity` `DefaultAzureCredential`), and Azure Key Vault (`azure-kv`). Zero Claude Code or Anthropic dependencies.
- **15 Cohesive Skills:** Rationalized from 64 overlapping skills into 15 non-overlapping domain skills with zero duplicated boilerplate.
- **Deterministic Runtime, AI Authoring:** Playwright tests execute deterministically with zero LLM calls. Models assist only during authoring, retrieval, RCA, and evaluation.
- **Machine-Enforced Governance:** Copilot PreToolUse/PostToolUse hooks, 10 AST ESLint rules (`noInlineConfig: true`), OPA policy (`policy/qa.rego`), fail-closed target allowlists, and artifact secret scrubbing.

## Quick Verification
```bash
npm ci --ignore-scripts
npm run verify:pack
npm run test:pack
```
