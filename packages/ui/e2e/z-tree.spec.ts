import { expect, test } from '@playwright/test';

test.setTimeout(60_000);

test.describe('ZTree', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('the chevron toggles child rows', async ({ page }) => {
    const tree = page.getByTestId('tree-expand');
    const content = tree.locator('[data-slot="collapsible-content"]');
    const trigger = tree.getByRole('button', { name: 'Parent' });

    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(content).toHaveAttribute('data-state', 'closed');

    await trigger.locator('.lucide-chevron-right').click();

    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(content).toHaveAttribute('data-state', 'open');
    await expect(trigger.locator('.lucide-chevron-down')).toHaveCount(1);

    await trigger.locator('.lucide-chevron-down').click();

    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(content).toHaveAttribute('data-state', 'closed');
  });

  test('selecting rows reports the node value', async ({ page }) => {
    const tree = page.getByTestId('tree-select');
    const output = page.getByTestId('state-tree');

    await tree.getByText('Leaf', { exact: true }).click();
    await expect(output).toHaveText('leaf');

    await tree.getByText('Parent', { exact: true }).click();
    await expect(output).toHaveText('parent');
  });

  test('defaultExpandAll renders nested rows immediately', async ({ page }) => {
    const tree = page.getByTestId('tree-default');
    const content = tree.locator('[data-slot="collapsible-content"]');

    await expect(content).toHaveAttribute('data-state', 'open');
    await expect(tree.getByText('Child 1', { exact: true })).toBeVisible();
    await expect(tree.getByText('Child 2', { exact: true })).toBeVisible();
  });
});
