---
name: playwright-ui-authoring
description: >-
  Authors Playwright UI tests bottom-up — semantic getByRole locators, replacing XPath, single-route
  Page Objects, multi-page Modules, ARIA snapshots, deterministic page.clock expiry/time control,
  and specs importing from @fixtures. Use whenever someone asks to write, add, or update Playwright UI
  specs, Page Objects, Modules, replace XPath with getByRole locators, add ARIA snapshots, or test
  clock expiry with page.clock. Not for API/contract tests (playwright-api-and-contract-testing),
  fixtures/data factories (playwright-fixtures-and-data), accessibility/LCP audits
  (accessibility-and-performance), or repairing drifted locators via Playwright Healer
  (governed-test-healing).
---

# Playwright UI Authoring

## Purpose
Build maintainable, parallel-safe Playwright UI automation following the strict Page Object -> Module -> Fixture -> Spec architecture.

## Scope
- **In scope:** Semantic locators (`getByRole`, `getByLabel`, `getByPlaceholder`, `getByText`, `getByTestId`), `src/pages/*.page.ts`, `src/modules/*.module.ts`, `tests/e2e/**/*.spec.ts`, `toMatchAriaSnapshot`, and `page.clock`.
- **Out of scope:** API-only specs (`playwright-api-and-contract-testing`), fixture lifecycle wiring (`playwright-fixtures-and-data`), and visual pixel diffs (`visual-and-responsive-testing`).

## Responsibilities
- Enforce locator hierarchy: `getByRole` > `getByLabel` > `getByPlaceholder` > `getByText` > `getByTestId`. XPath is banned.
- Maintain one Page Object per route (`readonly path`), initializing locators inside `constructor(readonly page: Page)`. Keep assertions in specs, never in Page Objects.
- Extract a Module in `src/modules/` only when a multi-page flow is shared by 3+ specs.
- Use `page.clock.install()` before `goto()` for time-dependent tests instead of sleeps.

## Execution Instructions
1. Search `src/pages/`, `src/modules/`, and `src/fixtures/index.ts` to reuse existing abstractions.
2. Add or update Page Objects/Modules first, then register new classes in `src/fixtures/index.ts`.
3. Write specs importing `{ test, expect }` from `@fixtures` with relative navigation, `test.step()`, web-first assertions, and one `@P0/@P1/@P2` + feature tag.
4. Run `npm run verify` and execute new tests with `npx playwright test <spec> --repeat-each=3`.

## Inputs and Outputs
- **Inputs:** Approved scenario table, existing `@fixtures` inventory.
- **Outputs:** `src/pages/*.page.ts`, `src/modules/*.module.ts`, `tests/e2e/**/*.spec.ts`.

## Dependencies
- `@fixtures`, `eslint/qa-rules.mjs`, `prompts/test-generation.md`.

## Example
```ts
import { test, expect } from '@fixtures';

test('customer views main navigation', { tag: ['@P1', '@home', '@smoke'] }, async ({ homePage }) => {
  await test.step('open home page', async () => {
    await homePage.open();
  });
  await expect(homePage.heading).toBeVisible();
});
```
