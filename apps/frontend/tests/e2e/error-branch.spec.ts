import { expect, test } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';

import { MOCK_BACKEND_API_URL } from './e2e-ports';
import { login, readBackendState } from './helpers';
import { waitForHydration } from './hydration';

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
  const response = await request.post(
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
    await Promise.all([
      dialog.getByRole('button', { name: '保存' }).click(),
      expect(page.getByText('保存失败，请重试')).toBeVisible({
        timeout: 10000,
      }),
    ]);

    await expect(page.getByText('Something went wrong!')).toHaveCount(0);
    await expect(page.getByText('无法保存的照片', { exact: true })).toHaveCount(
      0,
    );
    await expect(page.getByText('风景照', { exact: true })).toBeVisible();
    await expect
      .poll(
        async () =>
          (await readBackendState(request)).photos.find((p) => p.id === 1)
            ?.name,
        { timeout: 10000 },
      )
      .toBe('风景照');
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
    await Promise.all([
      page.getByRole('button', { name: '确定' }).click(),
      expect(page.getByText('删除失败，请重试')).toBeVisible({
        timeout: 10000,
      }),
    ]);

    await expect(page.getByText('Something went wrong!')).toHaveCount(0);

    await expect(card).toHaveCount(1);
    await expect
      .poll(
        async () =>
          (await readBackendState(request)).photos.some((p) => p.id === 2),
        { timeout: 10000 },
      )
      .toBe(true);
  });

  test('clearing the injected failure lets the very same request succeed again', async ({
    page,
    request,
  }) => {
    await login(page);
    await page.goto('/photos');
    await waitForHydration(page);

    await failEndpoint(request, '/api/cms/photos/update', 'Injected update');

    await expect
      .poll(async () => (await readBackendState(request)).endpointFailures, {
        timeout: 10000,
      })
      .toEqual([
        {
          path: '/api/cms/photos/update',
          code: 'ERR9000',
          message: 'Injected update',
          status: 500,
        },
      ]);

    const card = page
      .locator('[data-slot="card"]')
      .filter({ hasText: '风景照' });
    await card.getByRole('button', { name: '编辑' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('名称').fill('恢复后的照片');
    await Promise.all([
      dialog.getByRole('button', { name: '保存' }).click(),
      expect(page.getByText('保存失败，请重试')).toBeVisible({
        timeout: 10000,
      }),
    ]);

    await expect(page.getByText('Something went wrong!')).toHaveCount(0);
    await expect(page.getByText('风景照', { exact: true })).toBeVisible();
    await expect(page.getByText('恢复后的照片')).toHaveCount(0);

    const cleared = await request.post(
      `${MOCK_BACKEND_API_URL}/test/fail-endpoint/clear`,
    );
    expect(cleared.ok()).toBe(true);

    await expect
      .poll(async () => (await readBackendState(request)).endpointFailures, {
        timeout: 10000,
      })
      .toEqual([]);

    await card.getByRole('button', { name: '编辑' }).click();
    const retryDialog = page.getByRole('dialog');
    await retryDialog.getByLabel('名称').fill('恢复后的照片');
    await Promise.all([
      retryDialog.getByRole('button', { name: '保存' }).click(),
      expect(page.getByText('照片已保存')).toBeVisible({ timeout: 10000 }),
    ]);
    await expect(page.getByText('恢复后的照片', { exact: true })).toBeVisible({
      timeout: 10000,
    });

    await expect
      .poll(
        async () =>
          (await readBackendState(request)).photos.find((p) => p.id === 1)
            ?.name,
        { timeout: 10000 },
      )
      .toBe('恢复后的照片');
  });
});
