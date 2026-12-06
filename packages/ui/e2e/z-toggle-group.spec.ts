import { expect, test } from '@playwright/test';

test.setTimeout(60_000);

test.describe('ZToggleGroup', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('type="single" selects exactly one item', async ({ page }) => {
    const group = page.getByTestId('toggle-single');
    const output = page.getByTestId('state-toggle-single');

    await expect(output).toHaveText('');

    await group.getByText('One', { exact: true }).click();
    await expect(output).toHaveText('one');
    await expect(group.getByText('One', { exact: true })).toHaveAttribute(
      'data-state',
      'on',
    );

    await group.getByText('Two', { exact: true }).click();
    await expect(output).toHaveText('two');
    await expect(group.getByText('One', { exact: true })).toHaveAttribute(
      'data-state',
      'off',
    );
    await expect(group.getByText('Two', { exact: true })).toHaveAttribute(
      'data-state',
      'on',
    );
  });

  test('type="multiple" toggles items independently', async ({ page }) => {
    const group = page.getByTestId('toggle-multiple');
    const output = page.getByTestId('state-toggle-multiple');

    await group.getByText('One', { exact: true }).click();
    await group.getByText('Two', { exact: true }).click();
    await expect(output).toHaveText('one,two');

    await group.getByText('One', { exact: true }).click();
    await expect(output).toHaveText('two');
    await expect(group.getByText('One', { exact: true })).toHaveAttribute(
      'data-state',
      'off',
    );
    await expect(group.getByText('Two', { exact: true })).toHaveAttribute(
      'data-state',
      'on',
    );
  });
});
