import { expect, test } from '@playwright/test';

test.setTimeout(60_000);

test.describe('ZPagination', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('bounds disable prev/next and page clicks report the new page', async ({
    page,
  }) => {
    const controlled = page.getByTestId('pagination-controlled');
    const output = page.getByTestId('state-page');

    await expect(controlled.getByLabel('Go to previous page')).toHaveClass(
      /pointer-events-none/,
    );

    await controlled.getByRole('link', { name: '3', exact: true }).click();
    await expect(output).toHaveText('3');
    await expect(
      controlled.getByRole('link', { name: '3', exact: true }),
    ).toHaveAttribute('aria-current', 'page');

    await controlled.getByLabel('Go to next page').click();
    await expect(output).toHaveText('4');

    await controlled.getByRole('link', { name: '5', exact: true }).click();
    await expect(output).toHaveText('5');
    await expect(controlled.getByLabel('Go to next page')).toHaveClass(
      /pointer-events-none/,
    );
  });

  test('renders ellipsis for a long page range', async ({ page }) => {
    await expect(
      page
        .getByTestId('pagination-long')
        .locator('[data-slot="pagination-ellipsis"]'),
    ).toHaveCount(2);
  });

  test('getHref renders real links', async ({ page }) => {
    const links = page.getByTestId('pagination-links');

    await expect(
      links.getByRole('link', { name: '5', exact: true }),
    ).toHaveAttribute('href', '/posts?page=5');
    await expect(links.getByLabel('Go to next page')).toHaveAttribute(
      'href',
      '/posts?page=3',
    );
  });
});
