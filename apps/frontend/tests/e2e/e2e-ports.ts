import { renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

function readPort(name: string): number | undefined {
  const raw = process.env[name];
  if (!raw) return undefined;
  const parsed = Number.parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

const envAppPort = readPort('E2E_APP_PORT');
const envMockPort = readPort('E2E_MOCK_BACKEND_PORT');

const PORT_BAND_MIN = 14000;
const PORT_BAND_MAX = 17999;

const derivedBase =
  PORT_BAND_MIN + Math.floor(Math.random() * (PORT_BAND_MAX - PORT_BAND_MIN));

export const APP_PORT =
  envAppPort ?? (envMockPort !== undefined ? envMockPort - 1 : derivedBase);
export const MOCK_BACKEND_PORT =
  envMockPort ?? (envAppPort !== undefined ? envAppPort + 1 : derivedBase + 1);

process.env.E2E_APP_PORT = String(APP_PORT);
process.env.E2E_MOCK_BACKEND_PORT = String(MOCK_BACKEND_PORT);

const PORTS_FILE_PATH = fileURLToPath(
  new URL('./.ports.json', import.meta.url),
);

try {
  const tempPath = `${PORTS_FILE_PATH}.${process.pid}.tmp`;
  writeFileSync(
    tempPath,
    `${JSON.stringify(
      { appPort: APP_PORT, mockBackendPort: MOCK_BACKEND_PORT },
      null,
      2,
    )}\n`,
    'utf8',
  );
  renameSync(tempPath, PORTS_FILE_PATH);
} catch {
  console.warn(`[e2e-ports] 端口文件写入失败: ${PORTS_FILE_PATH}`);
}

export const APP_URL = `http://127.0.0.1:${APP_PORT}`;

export const MOCK_BACKEND_URL = `http://127.0.0.1:${MOCK_BACKEND_PORT}`;
export const MOCK_BACKEND_API_URL = `${MOCK_BACKEND_URL}/api`;

export const MOCK_BUCKET_PATH = '/mock-bucket/';

export function mockObjectUrl(key: string): string {
  return `${MOCK_BACKEND_URL}${MOCK_BUCKET_PATH}${key}?x-oss-signature=e2e-mock&x-oss-expires=900`;
}
