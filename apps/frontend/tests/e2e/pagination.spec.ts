import { expect, test } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';

import { MOCK_BACKEND_API_URL } from './e2e-ports';
import { waitForHydration } from './hydration';

async function seed(
  request: APIRequestContext,
  collection: 'articles' | 'photos' | 'albums',
  count: number,
) {
  const response = await request.post(`${MOCK_BACKEND_API_URL}/test/seed`, {
    data: { collection, count },
  });
  expect(response.ok()).toBe(true);
}

async function login(page: Page) {
  await page.goto('/login');
  await page.getByLabel('用户名').fill('admin');
  await page.getByLabel('密码').fill('123456');
  await page.getByRole('button', { name: '登录' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

function pageSizeTrigger(page: Page) {
  return page.getByRole('combobox');
}

test.describe('Pagination', () => {
  test.beforeEach(async ({ request }) => {
    await request.post(`${MOCK_BACKEND_API_URL}/test/reset`);
  });

  test('articles slice by page, navigate to the next page, and re-slice on page size', async ({
    page,
    request,
  }) => {
    await seed(request, 'articles', 13);
    await login(page);
    await page.goto('/articles');
    await waitForHydration(page);

    const content = page.locator('#cms-layout-content');
    await expect(content.getByText('文章列表')).toBeVisible();

    await expect(content.getByText('First Article')).toBeVisible();
    await expect(
      content.getByText('种子文章 8', { exact: true }),
    ).toBeVisible();
    await expect(content.getByText('种子文章 9', { exact: true })).toHaveCount(
      0,
    );

    const pager = page.getByRole('navigation', { name: 'pagination' });
    await pager.getByLabel('Go to next page').click();

    await expect(page).toHaveURL(/\/articles\?.*page=2/);
    await expect(
      content.getByText('种子文章 9', { exact: true }),
    ).toBeVisible();
    await expect(
      content.getByText('种子文章 13', { exact: true }),
    ).toBeVisible();
    await expect(content.getByText('First Article')).toHaveCount(0);

    await pageSizeTrigger(page).click();
    await page.getByRole('option', { name: '每页 50 条' }).click();

    await expect(page).toHaveURL(/\/articles\?.*page=1/);
    await expect(content.getByText('First Article')).toBeVisible();
    await expect(
      content.getByText('种子文章 13', { exact: true }),
    ).toBeVisible();
    await expect(
      content.getByText('种子文章 9', { exact: true }),
    ).toBeVisible();
  });

  test('photos slice by page and the page size change re-slices the grid', async ({
    page,
    request,
  }) => {
    await seed(request, 'photos', 23);
    await login(page);
    await page.goto('/photos');
    await waitForHydration(page);

    const content = page.locator('#cms-layout-content');
    await expect(
      content.getByText('风景照', { exact: true }).first(),
    ).toBeVisible();

    await expect(
      content.getByText('种子照片 18', { exact: true }),
    ).toBeVisible();
    await expect(content.getByText('种子照片 19', { exact: true })).toHaveCount(
      0,
    );

    const pager = page.getByRole('navigation', { name: 'pagination' });
    await pager.getByLabel('Go to next page').click();

    await expect(page).toHaveURL(/\/photos\?.*page=2/);
    await expect(
      content.getByText('种子照片 19', { exact: true }),
    ).toBeVisible();
    await expect(
      content.getByText('种子照片 23', { exact: true }),
    ).toBeVisible();
    await expect(content.getByText('风景照', { exact: true })).toHaveCount(0);

    await pageSizeTrigger(page).click();
    await page.getByRole('option', { name: '每页 10 条' }).click();

    await expect(page).toHaveURL(/\/photos\?.*page=1/);
    await expect(content.getByText('风景照', { exact: true })).toBeVisible();
    await expect(
      content.getByText('种子照片 8', { exact: true }),
    ).toBeVisible();
    await expect(content.getByText('种子照片 9', { exact: true })).toHaveCount(
      0,
    );
  });
});
