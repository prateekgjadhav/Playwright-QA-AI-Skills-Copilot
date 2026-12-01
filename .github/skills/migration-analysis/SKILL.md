---
name: migration-analysis
description: >-
  Performs read-only analysis of legacy Cypress, Selenium, WebdriverIO, TestCafe, or Robot Framework
  suites and outputs a risk-ordered Playwright migration plan, effort estimate, and pattern mapping.
  Use whenever a team plans to migrate, port, or estimate effort for Cypress, Selenium, WebdriverIO,
  TestCafe, or Robot Framework tests to Playwright. Not for writing the migrated Playwright code
  (playwright-ui-authoring), API/contract tests (playwright-api-and-contract-testing), or CI
  (ci-cd-and-sharding).
---

# Legacy Suite Migration Analysis

## Purpose
Convert legacy automation behavior (not line-by-line syntax) into an actionable, risk-prioritized Playwright migration roadmap.

## Scope
- **In scope:** Read-only inventory of legacy specs, custom commands, page objects, explicit waits, XPath selectors, and CI triggers; producing `.agents/out/migration-plan.md`.
- **Out of scope:** Deleting legacy suites or authoring new Playwright tests (`playwright-ui-authoring`).

## Responsibilities
- Map legacy patterns to Playwright idioms: `cy.get().should()` -> web-first `expect(locator)`, `driver.findElement(By.xpath)` -> `getByRole`/`getByLabel`, `cy.intercept` -> `page.route`, `Thread.sleep`/`cy.wait(ms)` -> web-first assertions or `page.clock`.
- Account for every legacy file and flag blockers (custom browser plugins, cross-origin iframes, multi-tab flows, file downloads).

## Execution Instructions
1. Call `rag_context` with `intent: "migrate"` to retrieve past team migration patterns.
2. Inventory legacy files, selectors, waits, fixtures, and test data dependencies read-only.
3. Group into waves (`@P0` smoke first) with effort sizing and blockers.
4. Write `.agents/out/migration-plan.md` for engineering review before rewriting any spec.

## Inputs and Outputs
- **Inputs:** Legacy test directory, `qa-knowledge` migration memory.
- **Outputs:** `.agents/out/migration-plan.md`.

## Dependencies
- `qa-knowledge` (`rag_context`), `AGENTS.md`.

## Example
```markdown
| Legacy Pattern | Playwright Equivalent | Skill Owner |
|---|---|---|
| `cy.wait(2000)` | `await expect(locator).toBeVisible()` | `playwright-ui-authoring` |
| `cy.intercept('/api/pay')` | `await page.route('**/api/pay', ...)` | `playwright-fixtures-and-data` |
```
