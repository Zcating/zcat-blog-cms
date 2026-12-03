import { expect, test, type Page } from '@playwright/test';

test.setTimeout(60_000);

async function bodyChildren(page: Page) {
  return page.evaluate(() => document.body.children.length);
}

test.describe('ZDialog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('alert renders outside the harness root and resolves on confirm', async ({
    page,
  }) => {
    const before = await bodyChildren(page);

    await page.getByTestId('dialog-alert-trigger').click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Alert title');
    await expect(dialog).toContainText('Alert body');

    const inRoot = await dialog.evaluate((el) => Boolean(el.closest('#root')));
    expect(inRoot).toBe(false);

    await page.getByRole('button', { name: '确定', exact: true }).click();

    await expect(page.getByTestId('state-dialog')).toHaveText('alert-resolved');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('[data-slot="dialog-content"]')).toHaveCount(0);
    await expect(page.locator('[data-slot="dialog-overlay"]')).toHaveCount(0);
    await expect.poll(() => bodyChildren(page)).toBe(before);
  });

  test('confirm resolves true for confirm and false for cancel', async ({
    page,
  }) => {
    const before = await bodyChildren(page);

    await page.getByTestId('dialog-confirm-trigger').click();
    await expect(page.getByRole('dialog')).toContainText('Confirm title');
    await page.getByRole('button', { name: '取消', exact: true }).click();
    await expect(page.getByTestId('state-dialog')).toHaveText('confirm-false');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect.poll(() => bodyChildren(page)).toBe(before);

    await page.getByTestId('dialog-confirm-trigger').click();
    await expect(page.getByRole('dialog')).toContainText('Confirm body');
    await page.getByRole('button', { name: '确定', exact: true }).click();
    await expect(page.getByTestId('state-dialog')).toHaveText('confirm-true');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect.poll(() => bodyChildren(page)).toBe(before);
  });

  test('show renders custom footer and the close button removes the portal', async ({
    page,
  }) => {
    const before = await bodyChildren(page);

    await page.getByTestId('dialog-show-trigger').click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Show title');
    await expect(dialog).toContainText('Show body');

    await page.getByRole('button', { name: 'Close show' }).click();

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('[data-slot="dialog-content"]')).toHaveCount(0);
    await expect(page.locator('[data-slot="dialog-overlay"]')).toHaveCount(0);
    await expect.poll(() => bodyChildren(page)).toBe(before);
  });

  test('show invokes the user onClose callback exactly once', async ({
    page,
  }) => {
    const before = await bodyChildren(page);

    await page.getByTestId('dialog-show-trigger').click();
    await expect(page.getByRole('dialog')).toContainText('Show title');
    await page.getByRole('button', { name: 'Close show' }).click();

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByTestId('state-dialog-close')).toHaveText('1');
    await expect.poll(() => bodyChildren(page)).toBe(before);
  });

  test('the header close button dismisses the dialog and destroys its portal', async ({
    page,
  }) => {
    const before = await bodyChildren(page);

    await page.getByTestId('dialog-alert-trigger').click();
    await expect(page.getByRole('dialog')).toBeVisible();

    await page.getByRole('button', { name: 'Close', exact: true }).click();

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('[data-slot="dialog-content"]')).toHaveCount(0);
    await expect(page.locator('[data-slot="dialog-overlay"]')).toHaveCount(0);
    await expect.poll(() => bodyChildren(page)).toBe(before);
  });

  test('repeated dialogs do not leak their containers', async ({ page }) => {
    const before = await bodyChildren(page);

    for (let index = 0; index < 4; index += 1) {
      await page.getByTestId('dialog-alert-trigger').click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('button', { name: '确定', exact: true }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }

    await expect.poll(() => bodyChildren(page)).toBe(before);
  });
});
