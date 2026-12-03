import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { MOCK_BACKEND_API_URL } from './e2e-ports';
import { waitForHydration } from './hydration';

async function login(page: Page) {
  await page.goto('/login');
  await page.getByLabel('用户名').fill('admin');
  await page.getByLabel('密码').fill('123456');
  await page.getByRole('button', { name: '登录' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test.describe('Not found', () => {
  test.beforeEach(async ({ request }) => {
    await request.post(`${MOCK_BACKEND_API_URL}/test/reset`);
  });

  test('an unknown authenticated URL renders the product 404 page and protected routes stay usable', async ({
    page,
  }) => {
    await login(page);

    await page.goto('/this-cms-page-does-not-exist');

    await expect(
      page.getByRole('heading', { name: '页面未找到' }),
    ).toBeVisible();
    await expect(
      page.getByText('您访问的页面可能已被删除、重命名或暂时不可用。'),
    ).toBeVisible();
    await expect(page.getByText('返回首页').first()).toBeVisible();
    await expect(page.locator('a[href="/dashboard"]')).toHaveCount(1);
    await expect(page.getByText('Something went wrong!')).toHaveCount(0);

    await page.goto('/dashboard');
    await waitForHydration(page);
    await expect(page.locator('[data-sidebar="footer"]')).toBeVisible();
    await expect(page.locator('#cms-layout-content')).toBeVisible();
    await expect(page.getByRole('heading', { name: '仪表盘' })).toBeVisible();
  });
});
