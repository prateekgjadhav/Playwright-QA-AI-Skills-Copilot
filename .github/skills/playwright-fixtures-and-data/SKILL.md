---
name: playwright-fixtures-and-data
description: >-
  Builds typed Playwright fixtures in src/fixtures/index.ts, worker-isolated synthetic data
  factories with automatic teardown in src/data/, and scoped page.route or scrubbed HAR mocks in
  src/mocks/. Use whenever a spec needs dependency injection, parallel data isolation, cleanup
  teardown, or third-party network stubbing. Not for credentials or multi-role auth
  (auth-and-secret-management) or Page Objects (playwright-ui-authoring).
---

# Playwright Fixtures, Synthetic Data & Mocking

## Purpose
Ensure deterministic test isolation through typed dependency injection, worker-unique synthetic data factories, and safe third-party network stubs.

## Scope
- **In scope:** `src/fixtures/index.ts` (`test` / `worker` scoped fixtures), `src/data/*.factory.ts`, and `src/mocks/` (`page.route` / `routeFromHAR`).
- **Out of scope:** Secret provider resolution and `storageState` auth (`auth-and-secret-management`), or testing the SUT API directly (`playwright-api-and-contract-testing`).

## Responsibilities
- Preserve the `auto: true` `egressGuard` fixture in `src/fixtures/index.ts`.
- Generate synthetic data seeded with `testInfo.workerIndex` + `randomUUID()` using reserved `.test` domains (`example.test`).
- Register API cleanup inside `try { await use(factory); } finally { await factory.cleanup(); }`.
- Mock only third-party/unstable dependencies (never the SUT itself); declare at most one handler per route pattern per file and scrub recorded HARs with `scripts/scrub-artifacts.mjs`.

## Execution Instructions
1. Decide fixture scope (`worker` for shared stateless/auth clients, `test` for `page`/`request`-bound helpers).
2. Implement synthetic factory classes with `build()` and API-backed `create()` + `cleanup()`.
3. Wire into `src/fixtures/index.ts` and validate with `npm run verify`.

## Inputs and Outputs
- **Inputs:** Entity schema/API endpoints or third-party host pattern.
- **Outputs:** `src/data/*.factory.ts`, `src/fixtures/index.ts`, `src/mocks/*`.

## Dependencies
- `src/config/load.ts`, `scripts/scrub-artifacts.mjs`, `eslint/qa-rules.mjs` (`unique-mock-route`).

## Example
```ts
users: async ({ request }, use, testInfo) => {
  const factory = new UserFactory(request, testInfo.workerIndex);
  try {
    await use(factory);
  } finally {
    await factory.cleanup();
  }
}
```
