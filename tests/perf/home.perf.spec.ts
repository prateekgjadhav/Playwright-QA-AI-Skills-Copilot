import { test, expect } from '@fixtures';

test('home page LCP stays within lab budget', { tag: ['@P2', '@home', '@perf'] }, async ({ page, homePage }) => {
  await page.addInitScript(() => {
    (window as unknown as { __lcp?: number }).__lcp = 0;
    new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const last = entries.at(-1);
      if (last) (window as unknown as { __lcp?: number }).__lcp = last.startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  });
  await homePage.open();
  await expect(homePage.heading).toBeVisible();
  const lcp = await page.evaluate(() => (window as unknown as { __lcp?: number }).__lcp ?? 0);
  expect(lcp).toBeLessThanOrEqual(2500);
});
