function readPort(name: string): number | undefined {
  const raw = process.env[name];
  if (!raw) return undefined;
  const parsed = Number.parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

const envAppPort = readPort('E2E_APP_PORT');
const envMockPort = readPort('E2E_MOCK_BACKEND_PORT');

const derivedBase = 14000 + Math.floor(Math.random() * 4000);

export const APP_PORT =
  envAppPort ?? (envMockPort !== undefined ? envMockPort - 1 : derivedBase);
export const MOCK_BACKEND_PORT =
  envMockPort ?? (envAppPort !== undefined ? envAppPort + 1 : derivedBase + 1);

process.env.E2E_APP_PORT = String(APP_PORT);
process.env.E2E_MOCK_BACKEND_PORT = String(MOCK_BACKEND_PORT);

export const APP_URL = `http://127.0.0.1:${APP_PORT}`;

export const MOCK_BACKEND_URL = `http://127.0.0.1:${MOCK_BACKEND_PORT}`;
export const MOCK_BACKEND_API_URL = `${MOCK_BACKEND_URL}/api`;

export const MOCK_BUCKET_PATH = '/mock-bucket/';

export function mockObjectUrl(key: string): string {
  return `${MOCK_BACKEND_URL}${MOCK_BUCKET_PATH}${key}?x-oss-signature=e2e-mock&x-oss-expires=900`;
}
