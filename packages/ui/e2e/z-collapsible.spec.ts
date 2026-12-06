import { expect, test } from '@playwright/test';

test.setTimeout(60_000);

test.describe('ZCollapsible', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('the trigger toggles content and aria-expanded', async ({ page }) => {
    const collapsible = page.getByTestId('collapsible-uncontrolled');
    const trigger = collapsible.getByRole('button', { name: 'Details' });
    const content = collapsible.locator('[data-slot="collapsible-content"]');

    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(content).toHaveAttribute('data-state', 'closed');

    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(content).toHaveAttribute('data-state', 'open');

    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(content).toHaveAttribute('data-state', 'closed');
  });

  test('controlled open/onOpenChange works', async ({ page }) => {
    const collapsible = page.getByTestId('collapsible-controlled');
    const trigger = collapsible.getByRole('button', {
      name: 'Controlled details',
    });
    const content = collapsible.locator('[data-slot="collapsible-content"]');
    const output = page.getByTestId('state-collapsible');

    await expect(output).toHaveText('false');
    await expect(content).toHaveAttribute('data-state', 'closed');

    await trigger.click();
    await expect(output).toHaveText('true');
    await expect(content).toHaveAttribute('data-state', 'open');

    await trigger.click();
    await expect(output).toHaveText('false');
    await expect(content).toHaveAttribute('data-state', 'closed');
  });
});
