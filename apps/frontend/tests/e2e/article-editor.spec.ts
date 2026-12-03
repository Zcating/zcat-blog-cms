import { expect, test } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';

import { MOCK_BACKEND_API_URL } from './e2e-ports';
import { waitForHydration } from './hydration';

interface TestStateData {
  articles: Array<{ id: number; title: string; excerpt: string }>;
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

async function openEditor(page: Page, path = '/articles/edit') {
  await page.goto(path);
  await waitForHydration(page);
  await expect(page.getByPlaceholder('请输入文章标题')).toBeVisible();
}

async function typeMarkdown(page: Page, text: string) {
  const content = page.locator('.cm-content[contenteditable="true"]');
  await content.click();
  await page.keyboard.type(text);
}

test.describe('Article editor', () => {
  test.beforeEach(async ({ request }) => {
    await request.post(`${MOCK_BACKEND_API_URL}/test/reset`);
  });

  test('creating an article posts it and the list shows the new row', async ({
    page,
    request,
  }) => {
    await login(page);
    await openEditor(page);

    await page.getByPlaceholder('请输入文章标题').fill('新建的文章');
    await page.getByPlaceholder('请输入文章摘要').fill('这篇文章的摘要');
    await typeMarkdown(page, 'Article body content.');

    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL(/\/articles\/\d+$/);
    await expect(page.getByText('文章标题：新建的文章')).toBeVisible();

    await expect
      .poll(
        async () =>
          (await readBackendState(request)).articles.map((a) => a.title),
        { timeout: 10000 },
      )
      .toContain('新建的文章');

    await page.getByRole('button', { name: '返回' }).click();
    await expect(page).toHaveURL(/\/articles$/);

    const content = page.locator('#cms-layout-content');
    await expect(
      content.locator('[data-slot="card"]').filter({ hasText: '新建的文章' }),
    ).toHaveCount(1);
  });

  test('editing prefills the record and saves the changed title', async ({
    page,
    request,
  }) => {
    await login(page);
    await openEditor(page, '/articles/edit?id=1');

    const titleInput = page.getByPlaceholder('请输入文章标题');
    await expect(titleInput).toHaveValue('First Article');
    await expect(page.getByPlaceholder('请输入文章摘要')).toHaveValue(
      'first excerpt',
    );

    await titleInput.fill('修改后的文章');
    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL(/\/articles\/1$/);
    await expect(page.getByText('文章标题：修改后的文章')).toBeVisible();

    await expect
      .poll(
        async () =>
          (await readBackendState(request)).articles.find((a) => a.id === 1)
            ?.title,
        { timeout: 10000 },
      )
      .toBe('修改后的文章');
  });

  test('an empty title shows the validation message and creates nothing', async ({
    page,
    request,
  }) => {
    await login(page);
    await openEditor(page);

    await page.getByPlaceholder('请输入文章摘要').fill('只有摘要没有标题');
    await typeMarkdown(page, 'Body without a title.');
    await page.locator('button[type="submit"]').click();

    await expect(page.getByText('文章标题不能为空')).toBeVisible();
    await expect(page).toHaveURL(/\/articles\/edit$/);

    const state = await readBackendState(request);
    expect(
      state.articles.map((article) => article.title),
      'an invalid form must never reach the backend',
    ).toEqual(['First Article', 'Second Article']);
  });

  test('a title over 50 characters is rejected before saving', async ({
    page,
  }) => {
    await login(page);
    await openEditor(page);

    await page.getByPlaceholder('请输入文章标题').fill('长'.repeat(51));
    await page.getByPlaceholder('请输入文章摘要').fill('摘要');
    await typeMarkdown(page, 'Body.');
    await page.locator('button[type="submit"]').click();

    await expect(page.getByText('文章标题不能超过50个字符')).toBeVisible();
    await expect(page).toHaveURL(/\/articles\/edit$/);
  });

  test('cancelling returns to the list without saving', async ({
    page,
    request,
  }) => {
    await login(page);
    await openEditor(page);

    await page.getByPlaceholder('请输入文章标题').fill('不该保存的文章');
    await page.getByRole('button', { name: '取消' }).click();

    await expect(page).toHaveURL(/\/articles$/);
    await expect(page.getByText('文章列表')).toBeVisible();

    await expect
      .poll(
        async () =>
          (await readBackendState(request)).articles.map((a) => a.title),
        { timeout: 10000 },
      )
      .toEqual(['First Article', 'Second Article']);
  });
});
