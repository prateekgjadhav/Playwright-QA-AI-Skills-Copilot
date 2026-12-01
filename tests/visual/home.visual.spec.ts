import { test, expect } from '@fixtures';

test('home navigation matches visual baseline', { tag: ['@P2', '@home', '@visual'] }, async ({ homePage }) => {
  await homePage.open();
  await expect(homePage.mainNav).toHaveScreenshot('home-nav.png', { animations: 'disabled' });
});
