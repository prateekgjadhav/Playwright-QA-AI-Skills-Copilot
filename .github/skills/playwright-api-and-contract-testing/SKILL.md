---
name: playwright-api-and-contract-testing
description: >-
  Writes Playwright APIRequestContext tests for REST/GraphQL endpoints and OpenAPI/JSON Schema
  contract drift checks using relative paths and strict response schema assertions. Use whenever an
  API endpoint needs functional tests, validation-error coverage, or schema contract verification.
  Not for stubbing third-party APIs (playwright-fixtures-and-data) or API security/SSRF probes
  (authorized-security-testing).
---

# Playwright API & Contract Testing

## Purpose
Validate functional API behavior, error handling, and provider/consumer schema compatibility deterministically using Playwright's `APIRequestContext`.

## Scope
- **In scope:** `tests/api/**/*.spec.ts`, `tests/contract/**/*.spec.ts`, relative endpoint calls, response status/header/payload assertions, and schema validation against committed OpenAPI/JSON schemas.
- **Out of scope:** Third-party network mocks (`playwright-fixtures-and-data`) and BOLA/SSRF/upload abuse (`authorized-security-testing`).

## Responsibilities
- Use relative URLs (`/api/...`) so `baseURL` and allowlist controls govern the host.
- Assert status codes, `content-type`, and structural JSON schema properties (never status alone).
- Classify schema changes as **breaking** (removed/renamed field, tightened type/requiredness) vs **additive** (new optional field).
- Clean up resources created during API tests.

## Execution Instructions
1. Inspect committed OpenAPI/JSON schema contracts or endpoint specs.
2. Author tests in `tests/api/<resource>.spec.ts` covering `2xx` success, `400`/`422` validation errors, `404`, and `401`/`403` authorization.
3. Author contract checks in `tests/contract/<service>.contract.spec.ts` validating live responses against the committed schema.
4. Run `npm run verify` and execute `npx playwright test tests/api tests/contract --repeat-each=3`.

## Inputs and Outputs
- **Inputs:** Endpoint specs, committed JSON/OpenAPI schemas.
- **Outputs:** `tests/api/*.spec.ts`, `tests/contract/*.contract.spec.ts`.

## Dependencies
- `@fixtures` (`request` context), `qa-config` `baseUrl`.

## Example
```ts
import { test, expect } from '@fixtures';

test('health endpoint contract holds', { tag: ['@P0', '@platform', '@smoke'] }, async ({ request }) => {
  const res = await request.get('/api/health');
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body).toMatchObject({ status: expect.any(String) });
});
```
