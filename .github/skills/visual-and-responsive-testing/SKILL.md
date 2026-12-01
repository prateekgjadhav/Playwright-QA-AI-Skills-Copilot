---
name: visual-and-responsive-testing
description: >-
  Implements masked toHaveScreenshot visual regression specs, manages CI-only baseline updates in
  the pinned Playwright container, and configures responsive mobile/tablet device emulation projects.
  Use whenever someone asks for visual screenshot tests, updating visual baselines after intended UI
  changes, or responsive/mobile viewport testing. Not for ARIA tree snapshots (playwright-ui-authoring)
  or WCAG accessibility audits (accessibility-and-performance).
---

# Visual & Responsive Testing

## Purpose
Catch unintended pixel regressions and responsive layout defects deterministically without flaky local OS font differences.

## Scope
- **In scope:** `tests/visual/**/*.visual.spec.ts`, `toHaveScreenshot({ mask, animations: 'disabled' })`, `.github/workflows/update-baselines.yml`, and Playwright `devices['Pixel 7']` / `devices['iPhone 15']` mobile projects.
- **Out of scope:** Structural ARIA snapshots (`playwright-ui-authoring`) or axe-core audits (`accessibility-and-performance`).

## Responsibilities
- Mask all dynamic content (timestamps, prices, avatars) and disable animations before taking pixel snapshots; use synthetic data only because binary PNGs cannot be text-scrubbed.
- **Never** run `--update-snapshots` locally for committed baselines; regenerate baselines exclusively via `update-baselines.yml` in the pinned Playwright Linux container and require `@org/design-qa` PR approval.
- Tag mobile emulation specs `@mobile` and never claim real-device hardware coverage from emulation.

## Execution Instructions
1. Stabilize viewport, fonts, and `page.clock` (if dates/timers appear) before `toHaveScreenshot()`.
2. Tag visual specs `@visual` under `tests/visual/`.
3. For intended UI changes, trigger `.github/workflows/update-baselines.yml` with the ticket ID and review the dedicated baseline PR.
4. For responsive checks, add device projects from `@playwright/test` `devices` and use `tap()` / viewport assertions.

## Inputs and Outputs
- **Inputs:** Target page/component locators, dynamic mask locators, device list.
- **Outputs:** `tests/visual/*.visual.spec.ts`, CI-generated baseline PRs, device projects in `playwright.config.ts`.

## Dependencies
- `.github/workflows/update-baselines.yml`, `@org/design-qa` CODEOWNERS approval.

## Example
```ts
import { test, expect } from '@fixtures';

test('home hero matches visual baseline', { tag: ['@P2', '@home', '@visual'] }, async ({ homePage }) => {
  await homePage.open();
  await expect(homePage.heading).toHaveScreenshot('home-heading.png', { animations: 'disabled' });
});
```
