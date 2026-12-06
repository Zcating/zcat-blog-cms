import { createHash } from 'node:crypto';

export const BLOG_PORT = Number(process.env.E2E_BLOG_PORT ?? 1024);
export const BLOG_URL = `http://localhost:${BLOG_PORT}`;

export const MOCK_BACKEND_PORT = Number(
  process.env.E2E_MOCK_BACKEND_PORT ?? 19080,
);
export const MOCK_BACKEND_URL = `http://127.0.0.1:${MOCK_BACKEND_PORT}`;
export const MOCK_BACKEND_API_URL = `${MOCK_BACKEND_URL}/api`;

export function objectSignature(key: string): string {
  return createHash('sha256').update(`blog-e2e:${key}`).digest('hex');
}

export function mockObjectUrl(key: string): string {
  return `${MOCK_BACKEND_URL}/${key}?X-Amz-Signature=${objectSignature(key)}&X-Amz-Expires=900`;
}
