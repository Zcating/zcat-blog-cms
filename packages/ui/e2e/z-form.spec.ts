import { expect, test } from '@playwright/test';

test.setTimeout(60_000);

test.describe('ZForm validation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('renders the items section title', async ({ page }) => {
    await expect(
      page.getByText('Profile section', { exact: true }),
    ).toBeVisible();
  });

  test('submitting invalid values surfaces field errors and does not submit', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Submit form' }).click();

    await expect(page.getByText('Title is required')).toBeVisible();
    await expect(page.getByText('Enter a valid email')).toBeVisible();
    await expect(page.getByTestId('state-form-submit')).toHaveText('');
  });

  test('submitting valid values calls onSubmit with parsed data', async ({
    page,
  }) => {
    await page.getByLabel('Title').fill('  Grace  ');
    await page.getByLabel('Email').fill('grace@example.com');

    await page.getByRole('button', { name: 'Submit form' }).click();

    await expect(page.getByTestId('state-form-submit')).toHaveText(
      '{"title":"Grace","email":"grace@example.com"}',
    );
  });
});
