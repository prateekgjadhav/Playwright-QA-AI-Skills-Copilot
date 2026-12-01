import { test, expect } from '@fixtures';

test('health response satisfies published contract', { tag: ['@P1', '@platform', '@contract'] }, async ({ request }) => {
  const res = await request.get('/api/health');
  expect(res.status()).toBe(200);
  const body = (await res.json()) as Record<string, unknown>;
  expect(typeof body.status).toBe('string');
});
