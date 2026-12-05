import { expect, test } from '@playwright/test';

test.setTimeout(60_000);

test.describe('ZForm validation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('populates the controls with the form default values', async ({
    page,
  }) => {
    await expect(page.getByLabel('Name')).toHaveValue('Grace Hopper');
    await expect(page.getByLabel('Bio')).toHaveValue('Compiler pioneer');
    await expect(page.getByTestId('state-name')).toHaveText('Grace Hopper');
    await expect(page.getByTestId('state-bio')).toHaveText('Compiler pioneer');
  });

  test('submitting invalid values surfaces field errors and does not submit', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Submit form' }).click();

    await expect(page.getByText('Title is required')).toBeVisible();
    await expect(page.getByText('Enter a valid email')).toBeVisible();
    await expect(page.getByLabel('Title')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    await expect(page.getByLabel('Email')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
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
