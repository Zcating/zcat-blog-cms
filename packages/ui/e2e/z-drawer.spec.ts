import { expect, test } from '@playwright/test';

test.setTimeout(60_000);

test.describe('ZDrawer', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('show renders content in a body portal and closing removes it', async ({
    page,
  }) => {
    await page.getByTestId('drawer-trigger').click();

    const title = page.getByText('Drawer title', { exact: true });
    await expect(title).toBeVisible();
    await expect(page.getByText('Drawer body', { exact: true })).toBeVisible();

    const inRoot = await title.evaluate((el) => Boolean(el.closest('#root')));
    expect(inRoot).toBe(false);

    await page.getByRole('button', { name: 'Close drawer' }).click();

    await expect(title).toHaveCount(0);
    await expect(page.getByTestId('state-drawer')).toHaveText('drawer-closed');
    await expect(page.locator('body > div')).toHaveCount(1);
  });
});
