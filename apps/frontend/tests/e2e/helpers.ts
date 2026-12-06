import { expect } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';

import { MOCK_BACKEND_API_URL } from './e2e-ports';
import { waitForHydration } from './hydration';

export interface TestStateData {
  albums: Array<{
    id: number;
    name: string;
    description: string;
    coverId: number | null;
  }>;
  photos: Array<{ id: number; name: string; albumId: number | null }>;
  articles: Array<{ id: number; title: string; excerpt: string }>;
  uploads: Array<{
    key: string;
    size: number;
    contentType: string;
    etag: string;
    md5: string;
    bodyBase64: string;
  }>;
  photoCreates: Array<Record<string, unknown>>;
  photoCreateResponses: Array<{
    name: string;
    url: string;
    thumbnailUrl: string;
    signedUrl: string;
    signedThumbnailUrl: string;
  }>;
  userInfoUpdates: Array<Record<string, unknown>>;
  userInfoUpdateResponses: Array<Record<string, unknown>>;
  logoutCalls: number;
  endpointFailures: Array<{
    path: string;
    code: string;
    message: string;
    status: number;
  }>;
}

export async function readBackendState(
  request: APIRequestContext,
): Promise<TestStateData> {
  const response = await request.get(`${MOCK_BACKEND_API_URL}/test/state`);
  return ((await response.json()) as { data: TestStateData }).data;
}

export async function login(page: Page): Promise<void> {
  await page.goto('/login');
  await waitForHydration(page);
  await page.getByLabel('用户名').fill('admin');
  await page.getByLabel('密码').fill('123456');
  await page.getByRole('button', { name: '登录' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}
