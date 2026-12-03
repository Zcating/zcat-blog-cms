import { expect, test } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';

import { MOCK_BACKEND_API_URL } from './e2e-ports';
import { waitForHydration } from './hydration';

const PHOTO_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

interface TestStateData {
  albums: Array<{
    id: number;
    name: string;
    description: string;
    coverId: number | null;
  }>;
  photos: Array<{ id: number; name: string; albumId: number | null }>;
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

async function openAlbum(page: Page, id = 1) {
  await page.goto(`/albums/${id}`);
  await waitForHydration(page);
  await expect(page.getByText('相册名称：默认相册')).toBeVisible();
}

test.describe('Album detail', () => {
  test.beforeEach(async ({ request }) => {
    await request.post(`${MOCK_BACKEND_API_URL}/test/reset`);
  });

  test('renders the header, actions, photo grid, and the empty picker state', async ({
    page,
  }) => {
    await login(page);
    await openAlbum(page);

    const content = page.locator('#cms-layout-content');
    await expect(content.getByText('相册描述：系统默认相册')).toBeVisible();
    await expect(
      content.getByRole('button', { name: '编辑相册' }),
    ).toBeVisible();
    await expect(
      content.getByRole('button', { name: '添加照片' }),
    ).toBeVisible();
    await expect(
      content.getByRole('button', { name: '选择照片' }),
    ).toBeVisible();
    await expect(content.getByText('风景照', { exact: true })).toBeVisible();
    await expect(content.getByText('人物照', { exact: true })).toBeVisible();

    await content.getByRole('button', { name: '选择照片' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('已选择 0/0 张照片')).toBeVisible();
    await expect(dialog.getByText('暂无照片')).toBeVisible();
    await dialog.getByRole('button', { name: '取消', exact: true }).click();
    await expect(dialog).toHaveCount(0);
  });

  test('editing the album updates the header and the backend record', async ({
    page,
    request,
  }) => {
    await login(page);
    await openAlbum(page);

    await page.getByRole('button', { name: '编辑相册' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('相册名称').fill('改名后的相册');
    await dialog.getByLabel('相册描述').fill('改名后的描述');
    await dialog.getByRole('button', { name: '保存' }).click();

    await expect(dialog).toHaveCount(0);
    await expect(page.getByText('相册名称：改名后的相册')).toBeVisible();
    await expect(page.getByText('相册描述：改名后的描述')).toBeVisible();

    await expect
      .poll(
        async () =>
          (await readBackendState(request)).albums.find((a) => a.id === 1),
        { timeout: 10000 },
      )
      .toMatchObject({ name: '改名后的相册', description: '改名后的描述' });
  });

  test('adding a photo uploads it and shows it in the album grid', async ({
    page,
    request,
  }) => {
    await login(page);
    await openAlbum(page);

    await page.getByRole('button', { name: '添加照片' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('照片名称').fill('相册新增照片');
    await dialog.locator('input[type="file"]').setInputFiles({
      name: 'photo.png',
      mimeType: 'image/png',
      buffer: PHOTO_BYTES,
    });
    await dialog.getByRole('button', { name: '确定' }).click();

    await expect
      .poll(
        async () =>
          (await readBackendState(request)).photos.find(
            (p) => p.name === '相册新增照片',
          )?.albumId,
        { timeout: 15000 },
      )
      .toBe(1);

    await expect(
      page.locator('#cms-layout-content').getByText('相册新增照片'),
    ).toBeVisible();
  });

  test('the hover overlay sets and unsets the album cover through the backend', async ({
    page,
    request,
  }) => {
    await login(page);
    await openAlbum(page);

    const card = page
      .locator('#cms-layout-content [data-slot="card"]')
      .filter({ hasText: '风景照' });
    await card.hover();
    await card.getByRole('button', { name: '设为封面' }).click();

    await expect
      .poll(
        async () =>
          (await readBackendState(request)).albums.find((a) => a.id === 1)
            ?.coverId,
        { timeout: 10000 },
      )
      .toBe(1);

    await card.hover();
    await expect(card.getByRole('button', { name: '取消封面' })).toBeVisible();
  });

  test('the photo picker selects unassigned photos and adds them to the album', async ({
    page,
    request,
  }) => {
    await request.post(`${MOCK_BACKEND_API_URL}/test/seed`, {
      data: { collection: 'photos', count: 2 },
    });
    await login(page);
    await openAlbum(page);

    await page.getByRole('button', { name: '选择照片' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('已选择 0/2 张照片')).toBeVisible();

    await dialog.getByRole('button', { name: '全选' }).click();
    await expect(dialog.getByText('已选择 2/2 张照片')).toBeVisible();
    await dialog.getByRole('button', { name: '确认选择' }).click();

    await expect
      .poll(
        async () =>
          (await readBackendState(request)).photos
            .filter((p) => p.name.startsWith('种子照片'))
            .map((p) => p.albumId),
        { timeout: 10000 },
      )
      .toEqual([1, 1]);

    const content = page.locator('#cms-layout-content');
    await expect(
      content.getByText('种子照片 1', { exact: true }),
    ).toBeVisible();
    await expect(
      content.getByText('种子照片 2', { exact: true }),
    ).toBeVisible();
  });
});
