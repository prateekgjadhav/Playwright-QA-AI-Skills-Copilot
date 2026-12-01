# GitHub Copilot Instructions — Enterprise Playwright QA Framework

Read and follow [AGENTS.md](../AGENTS.md) for the workflow, routing table, and shared non-negotiables.

## Playwright & TypeScript Standards
- **Imports:** Always `import { test, expect } from '@fixtures';`. Never construct Page Objects or Modules directly inside spec files (`new SomePage()` is blocked by AST lint).
- **Locators:** Priority order: `getByRole` > `getByLabel` > `getByPlaceholder` > `getByText` > `getByTestId`. XPath is strictly forbidden.
- **Page Objects:** One Page Object per route in `src/pages/` with `readonly path = '/route'`. Initialize all locators inside `constructor(readonly page: Page)` (never as field initializers, which fail under `useDefineForClassFields: true`). Keep assertions in specs, never in Page Objects.
- **Synchronization:** Use web-first assertions (`await expect(locator).toBeVisible()`). Never use `page.waitForTimeout()` or `'networkidle'`. Use `page.clock` for time-dependent flows.
- **Navigation & URLs:** Use relative paths only (`/cart`). Host resolution comes exclusively from `.agents/qa.config.json` via `baseURL`.
- **Tags:** Every `test()` must carry exactly one priority tag (`@P0`, `@P1`, or `@P2`) and at least one feature tag (e.g. `@checkout`).
- **Credentials & Data:** Never hard-code emails, tokens, or passwords. Use `secretProvider.get('<ref>')` for credentials and `UserFactory` / domain factories for parallel-safe synthetic test data (`example.test`).

## Microsoft AI & Security Boundaries
- **Microsoft LLM Only:** Use GitHub Copilot and Azure OpenAI / Azure AI Foundry via Microsoft Entra ID (`DefaultAzureCredential`) exclusively. External non-Microsoft model providers or legacy third-party agent config directories are prohibited.
- **Verification Gate:** Always run `npm run verify` before finishing a task.
