import { expect, test } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';

import { MOCK_BACKEND_API_URL } from './e2e-ports';
import { waitForHydration } from './hydration';

async function login(page: Page) {
  await page.goto('/login');
  await page.getByLabel('用户名').fill('admin');
  await page.getByLabel('密码').fill('123456');
  await page.getByRole('button', { name: '登录' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

async function failEndpoint(
  request: APIRequestContext,
  path: string,
  message: string,
) {
  const query = new URLSearchParams({
    path,
    code: 'ERR9000',
    message,
    status: '500',
  });
  const response = await request.get(
    `${MOCK_BACKEND_API_URL}/test/fail-endpoint?${query.toString()}`,
  );
  expect(response.ok()).toBe(true);
}

test.describe('Error branches', () => {
  test.beforeEach(async ({ request }) => {
    await request.post(`${MOCK_BACKEND_API_URL}/test/reset`);
  });

  test('a failed user-info save renders the inline error instead of the router error page', async ({
    page,
    request,
  }) => {
    await login(page);
    await page.goto('/user-info');
    await waitForHydration(page);

    await failEndpoint(
      request,
      '/api/cms/user-info/update',
      '保存失败，请重试',
    );

    await page.getByRole('button', { name: '编辑' }).click();
    await page.getByRole('textbox').first().fill('FailingAdmin');
    await page.getByRole('button', { name: '保存' }).click();

    const error = page.getByTestId('user-info-error');
    await expect(error).toBeVisible();
    await expect(error).toHaveAttribute('role', 'alert');
    await expect(error).toContainText('保存失败');
    await expect(page.getByText('Something went wrong!')).toHaveCount(0);
  });

  test('a failed photo save shows the retry notification', async ({
    page,
    request,
  }) => {
    await login(page);
    await page.goto('/photos');
    await waitForHydration(page);

    await failEndpoint(request, '/api/cms/photos/update', 'Injected update');

    const card = page
      .locator('[data-slot="card"]')
      .filter({ hasText: '风景照' });
    await card.getByRole('button', { name: '编辑' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('名称').fill('无法保存的照片');
    await dialog.getByRole('button', { name: '保存' }).click();

    await expect(page.getByText('保存失败，请重试')).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByText('Something went wrong!')).toHaveCount(0);
  });

  test('a failed photo delete shows the retry notification and keeps the row', async ({
    page,
    request,
  }) => {
    await login(page);
    await page.goto('/photos');
    await waitForHydration(page);

    await failEndpoint(request, '/api/cms/photos/delete', 'Injected delete');

    const card = page
      .locator('[data-slot="card"]')
      .filter({ hasText: '人物照' });
    await card.getByRole('button', { name: '删除' }).click();
    await expect(page.getByText('确定删除照片 人物照 吗？')).toBeVisible();
    await page.getByRole('button', { name: '确定' }).click();

    await expect(page.getByText('删除失败，请重试')).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByText('Something went wrong!')).toHaveCount(0);

    await expect(card).toHaveCount(1);
  });
});
