---
name: accessibility-and-performance
description: >-
  Runs automated WCAG 2.2 AA accessibility audits via @axe-core/playwright and measures lab Core Web
  Vitals (LCP, CLS, INP) against budgets in Chromium. Use whenever someone asks for accessibility,
  WCAG, screen reader checks, or Core Web Vitals / page load performance budgets. Not for ARIA
  structural snapshots (playwright-ui-authoring) or load/stress testing.
---

# Accessibility & Performance Vitals

## Purpose
Prevent serious/critical WCAG 2.2 AA regressions and detect client-side Core Web Vitals budget regressions in CI.

## Scope
- **In scope:** `tests/a11y/**/*.a11y.spec.ts` (`@a11y`), `tests/perf/**/*.perf.spec.ts` (`@perf`), `AxeBuilder` tag scans, and Chromium `PerformanceObserver` / CDP throttling lab checks.
- **Out of scope:** Manual screen-reader usability testing, ARIA snapshot authoring (`playwright-ui-authoring`), or backend load/stress testing.

## Responsibilities
- Scan meaningful interactive states (modals, drawers, forms) with `['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']` and fail on `serious` or `critical` impact violations.
- Never suppress axe rules globally; document valid third-party exceptions via `governance/waivers.json`.
- Report lab Web Vitals (`LCP`, `CLS`, `INP`) using medians across repeated runs under fixed throttling and never present lab metrics as production RUM data.

## Execution Instructions
1. Author accessibility specs under `tests/a11y/` using `new AxeBuilder({ page })` and attach violations JSON on failure.
2. Author lab performance specs under `tests/perf/` injecting a `PerformanceObserver` via `addInitScript`, checking `LCP <= budgetMs` and `CLS <= budget`.
3. Run `npm run verify` and execute `npx playwright test --grep "@a11y|@perf"`.

## Inputs and Outputs
- **Inputs:** Target routes/states, WCAG tags, LCP/CLS thresholds.
- **Outputs:** `tests/a11y/*.a11y.spec.ts`, `tests/perf/*.perf.spec.ts`, violation/vitals summaries.

## Dependencies
- `@axe-core/playwright`, Chromium CDP session (for throttling).

## Example
```ts
const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
const blocking = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
expect(blocking).toEqual([]);
```
