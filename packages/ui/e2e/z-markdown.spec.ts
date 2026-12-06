import { expect, test } from '@playwright/test';

test.setTimeout(60_000);

test.describe('ZMarkdown', () => {
  test.beforeEach(async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/');
  });

  test('renders headings, lists, thinking and code', async ({ page }) => {
    const markdown = page.getByTestId('demo-markdown');

    await expect(
      markdown.getByRole('heading', { name: 'Hello Markdown' }),
    ).toBeVisible();
    await expect(
      markdown.getByText('First item', { exact: true }),
    ).toBeVisible();
    await expect(
      markdown.getByText('Second item', { exact: true }),
    ).toBeVisible();
    await expect(
      markdown.getByText('Thinking...', { exact: true }),
    ).toBeVisible();
    await expect(
      markdown.getByText('Considered options.', { exact: true }),
    ).toBeVisible();
  });

  test('the code card copy button writes the source to the clipboard', async ({
    page,
  }) => {
    const card = page.getByTestId('demo-code-card');
    const copyButton = card.getByRole('button', { name: '复制' });
    await expect(copyButton).toBeVisible();

    await copyButton.click();

    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toContain('const direct = 1;');
  });

  test('the code card collapse toggle flips its label', async ({ page }) => {
    const card = page.getByTestId('demo-code-card');

    const collapseButton = card.getByRole('button', { name: '折叠' });
    await expect(collapseButton).toBeVisible();

    await collapseButton.click();
    await expect(card.getByRole('button', { name: '展开' })).toBeVisible();

    await card.getByRole('button', { name: '展开' }).click();
    await expect(card.getByRole('button', { name: '折叠' })).toBeVisible();
  });
});
