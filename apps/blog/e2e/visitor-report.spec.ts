import { expect, test } from '@playwright/test';

test('the root route reports a visit after mount', async ({ page }) => {
  const pageErrors: Error[] = [];
  page.on('pageerror', (error) => pageErrors.push(error));

  const visitRequest = page.waitForRequest((request) => {
    if (request.method() !== 'POST') {
      return false;
    }
    return new URL(request.url()).pathname === '/api/blog/visitor';
  });

  await page.route('**/api/blog/visitor', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: '0000', message: 'ok' }),
    }),
  );

  await page.goto('/');
  const request = await visitRequest;

  expect(request.method()).toBe('POST');
  expect(pageErrors).toEqual([]);
});
