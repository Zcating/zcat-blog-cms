import { expect, test } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';

import { MOCK_BACKEND_API_URL } from './e2e-ports';

interface TestStateData {
  logoutCalls: number;
}

async function readBackendState(
  request: APIRequestContext,
): Promise<TestStateData> {
  const response = await request.get(`${MOCK_BACKEND_API_URL}/test/state`);
  return ((await response.json()) as { data: TestStateData }).data;
}

async function login(page: Page) {
  await page.goto('/login');
  await page.getByLabel('用户名').fill('admin');
  await page.getByLabel('密码').fill('123456');
  await page.getByRole('button', { name: '登录' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

function logoutButton(page: Page) {
  return page.locator('[data-sidebar="footer"] button');
}

test.describe('Logout', () => {
  test.beforeEach(async ({ request }) => {
    await request.post(`${MOCK_BACKEND_API_URL}/test/reset`);
  });

  test('cancelling the confirmation keeps the user signed in', async ({
    page,
    request,
  }) => {
    await login(page);

    await logoutButton(page).click();
    await expect(page.getByText('确认退出当前账号？')).toBeVisible();

    await page.getByRole('button', { name: '取消' }).click();
    await expect(page.getByText('确认退出当前账号？')).toHaveCount(0);

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: '仪表盘' })).toBeVisible();

    expect(
      (await readBackendState(request)).logoutCalls,
      'the backend must not be told to log out when the user cancels',
    ).toBe(0);
  });

  test('confirming logs out, calls the backend, and a new session can reach protected routes', async ({
    page,
    request,
  }) => {
    await login(page);

    await logoutButton(page).click();
    await expect(page.getByText('确认退出当前账号？')).toBeVisible();
    await page.getByRole('button', { name: '退出' }).click();

    await expect(page).toHaveURL(/\/login(\?|$)/);
    await expect(page.getByLabel('用户名')).toBeVisible();

    await expect
      .poll(async () => (await readBackendState(request)).logoutCalls, {
        timeout: 10000,
      })
      .toBe(1);

    await login(page);

    await page.getByRole('link', { name: '文章管理' }).click();
    await expect(page).toHaveURL(/\/articles(\?|$)/);
    await expect(page.getByText('文章列表')).toBeVisible();
  });
});
