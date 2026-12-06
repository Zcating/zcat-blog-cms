import { expect, test } from '@playwright/test';

test.setTimeout(60_000);

const pngBuffer = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

test.describe('form value channel', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('syncs text and checkbox values', async ({ page }) => {
    await page.getByLabel('Name').fill('Ada');
    await page.getByLabel('Bio').fill('Hello world');

    await expect(page.getByTestId('state-name')).toHaveText('Ada');
    await expect(page.getByTestId('state-bio')).toHaveText('Hello world');

    await page.getByRole('checkbox', { name: 'Agree' }).click();
    await expect(page.getByTestId('state-agreed')).toHaveText('true');
  });

  test('syncs select value and label without controlled warnings', async ({
    page,
  }) => {
    const controlledWarnings: string[] = [];
    page.on('console', (message) => {
      if (/controlled|uncontrolled/i.test(message.text())) {
        controlledWarnings.push(message.text());
      }
    });

    const fruit = page.getByLabel('Fruit');
    await expect(fruit).toContainText('Pick a fruit');

    await fruit.click();
    await page.getByRole('option', { name: 'Banana' }).click();

    await expect(page.getByTestId('state-fruit')).toHaveText('banana');
    await expect(fruit).toContainText('Banana');

    await page.waitForTimeout(300);
    expect(controlledWarnings).toEqual([]);
  });

  test('syncs date value', async ({ page }) => {
    const trigger = page.getByLabel('Birth date');
    await expect(trigger).toContainText('选择日期');

    await trigger.click();
    await page.locator('button[data-day]:not([disabled])').first().click();

    await expect(page.getByTestId('state-date')).not.toHaveText('');
    await expect(trigger).not.toContainText('选择日期');
  });

  test('syncs cascader value', async ({ page }) => {
    await page.getByLabel('Area').click();
    await page.getByText('A', { exact: true }).click();
    await page.getByText('A1', { exact: true }).click();

    await expect(page.getByTestId('state-area')).toHaveText('A / A1');
  });

  test('syncs image upload value and label association', async ({ page }) => {
    const preview = page.getByRole('button', { name: '上传图片' });
    await preview.focus();

    const fileChooserPromise = page.waitForEvent('filechooser');
    await preview.press('Enter');
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles({
      name: 'avatar.png',
      mimeType: 'image/png',
      buffer: pngBuffer,
    });

    await expect(page.getByTestId('state-avatar')).toContainText('blob:');
    await expect(preview.locator('img')).toBeVisible();

    await page.getByRole('button', { name: '移除图片' }).click();

    await expect(page.getByTestId('state-avatar')).toHaveText('');
    await expect(page.getByRole('button', { name: '移除图片' })).toHaveCount(0);

    const avatarLabel = page.getByText('Avatar', { exact: true });
    const controlId = await avatarLabel.getAttribute('for');
    expect(controlId).toBeTruthy();
    await expect(page.locator(`button[id="${controlId}"]`)).toHaveAttribute(
      'type',
      'button',
    );
  });
});
