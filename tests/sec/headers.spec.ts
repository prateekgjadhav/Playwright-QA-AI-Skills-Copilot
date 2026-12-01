// Runs only in the security project when QA_SCOPE_FILE points to a valid scope.
import { test, expect } from '@fixtures';

test('responses carry hardening headers', { tag: ['@P1', '@security', '@headers'] }, async ({ request }) => {
  const res = await request.get('/');
  const h = res.headers();
  expect(h['strict-transport-security']).toMatch(/max-age=\d+/);
  expect(h['content-security-policy']).toBeTruthy();
  expect(h['x-content-type-options']).toBe('nosniff');
  expect(h['referrer-policy']).toBeTruthy();
});
