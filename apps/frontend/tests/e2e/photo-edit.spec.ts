import { expect, test } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';

import { MOCK_BACKEND_API_URL } from './e2e-ports';
import { waitForHydration } from './hydration';

interface TestStateData {
  photos: Array<{ id: number; name: string }>;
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

test.describe('Photo edit', () => {
  test.beforeEach(async ({ request }) => {
    await request.post(`${MOCK_BACKEND_API_URL}/test/reset`);
  });

  test('editing a photo saves the new name and the grid echoes it', async ({
    page,
    request,
  }) => {
    await login(page);
    await page.goto('/photos');
    await waitForHydration(page);

    const content = page.locator('#cms-layout-content');
    const card = content
      .locator('[data-slot="card"]')
      .filter({ hasText: '风景照' });
    await card.getByRole('button', { name: '编辑' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('名称').fill('风景照改名');
    await dialog.getByRole('button', { name: '保存' }).click();

    await expect(dialog).toHaveCount(0);
    await expect(
      content.getByText('风景照改名', { exact: true }),
    ).toBeVisible();

    await expect
      .poll(
        async () =>
          (await readBackendState(request)).photos.find((p) => p.id === 1)
            ?.name,
        { timeout: 10000 },
      )
      .toBe('风景照改名');
  });
});
