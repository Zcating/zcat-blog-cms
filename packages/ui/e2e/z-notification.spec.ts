import { expect, test } from '@playwright/test';

test.setTimeout(60_000);

test.describe('ZNotification', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('success toast renders the message and auto-dismisses', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Show success toast' }).click();

    const toast = page.getByText('Saved successfully');
    await expect(toast).toBeVisible();
    await expect(toast).toBeHidden({ timeout: 15_000 });
  });

  test('error toast renders the message as an error toast', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Show error toast' }).click();

    const toast = page.locator('[data-sonner-toast][data-type="error"]');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText('Something failed');
  });
});
