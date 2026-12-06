import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { optionsInterface } from '@thumbmarkjs/thumbmarkjs';

const { loadWasm, md5, thumbmarkGet, thumbmarkOptions } = vi.hoisted(() => ({
  loadWasm: vi.fn(async () => undefined),
  md5: vi.fn((_value: string) => 'signed-digest'),
  thumbmarkGet: vi.fn(async () => ({ thumbmark: 'device-abc' })),
  thumbmarkOptions: [] as optionsInterface[],
}));

vi.mock('@thumbmarkjs/thumbmarkjs', () => ({
  Thumbmark: class {
    constructor(options: optionsInterface) {
      thumbmarkOptions.push(options);
    }

    get() {
      return thumbmarkGet();
    }
  },
}));

vi.mock('@originjs/crypto-js-wasm', () => ({
  default: { MD5: Object.assign(md5, { loadWasm }) },
}));

import { StatisticsApi } from './statistics-api';

const BACKEND_CHECKSUMMED_FIELDS = [
  'browser',
  'device',
  'deviceId',
  'os',
  'pagePath',
  'pageTitle',
  'referrer',
];

const BACKEND_OS_VALUES = [
  'Android',
  'Linux',
  'Windows',
  'iOS',
  'iPadOS',
  'macOS',
];

const CHROME_ON_WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

interface CapturedRequest {
  url: string;
  init: RequestInit;
}

let captured: CapturedRequest[] = [];
let originalFetch: typeof globalThis.fetch;
let userAgentSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  captured = [];
  originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    captured.push({ url: String(input), init: init ?? {} });
    return {
      ok: true,
      status: 200,
      json: async () => ({ code: '0000', message: 'success', data: null }),
    } as Response;
  }) as typeof globalThis.fetch;
  userAgentSpy = vi
    .spyOn(window.navigator, 'userAgent', 'get')
    .mockReturnValue(CHROME_ON_WINDOWS);
});

afterEach(() => {
  userAgentSpy.mockRestore();
  globalThis.fetch = originalFetch;
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('uploadVisitRecord', () => {
  it('posts the visit record to the blog same-origin /api mount', async () => {
    await StatisticsApi.uploadVisitRecord('/post-board', '文章列表');

    expect(captured).toHaveLength(1);
    expect(new URL(captured[0].url, 'http://blog.invalid').pathname).toBe(
      '/api/blog/visitor',
    );
  });

  it('signs the record with a Data-Hash header so the backend can verify it', async () => {
    await StatisticsApi.uploadVisitRecord('/post-board', '文章列表');

    const headers = captured[0].init.headers as Record<string, string>;

    expect(headers['Data-Hash']).toBe('signed-digest');
    expect(md5).toHaveBeenCalled();
  });

  it('signs the same fields it sends, so the backend can rebuild the digest', async () => {
    await StatisticsApi.uploadVisitRecord('/post-board', '文章列表');

    const body = JSON.parse(String(captured[0].init.body)) as Record<
      string,
      string
    >;
    const signed = md5.mock.calls[0]?.[0] as string;
    const signedKeys = signed.split('&').map((pair) => pair.split('=')[0]);

    expect(signedKeys.slice().sort()).toEqual(Object.keys(body).sort());
  });

  it('sends exactly the fields the backend checksums, so the digest still matches', async () => {
    await StatisticsApi.uploadVisitRecord('/post-board', '文章列表');

    const body = JSON.parse(String(captured[0].init.body)) as Record<
      string,
      string
    >;

    expect(Object.keys(body).sort()).toEqual(BACKEND_CHECKSUMMED_FIELDS);
  });

  it('signs fields in a stable order, since the backend hashes them the same way', async () => {
    await StatisticsApi.uploadVisitRecord('/post-board', '文章列表');

    const signed = md5.mock.calls[0]?.[0] as string;
    const signedKeys = signed.split('&').map((pair) => pair.split('=')[0]);

    expect(signedKeys).toEqual(signedKeys.slice().sort());
  });

  it('reports the page and the browser it was read from', async () => {
    await StatisticsApi.uploadVisitRecord('/post-board', '文章列表');

    const body = JSON.parse(String(captured[0].init.body));

    expect(body).toMatchObject({
      pagePath: '/post-board',
      pageTitle: '文章列表',
      deviceId: 'device-abc',
    });
    expect(body.browser).toBeTruthy();
    expect(body.device).toBeTruthy();
  });

  it('reports an operating system the backend keeps, so the record is not dropped', async () => {
    await StatisticsApi.uploadVisitRecord('/post-board', '文章列表');

    const body = JSON.parse(String(captured[0].init.body));

    expect(body.os).toBeTruthy();
    expect(BACKEND_OS_VALUES).toContain(body.os);
  });

  it('skips the upload when the fingerprint library returns an empty device id', async () => {
    thumbmarkGet.mockResolvedValueOnce({ thumbmark: '' });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.resetModules();
    const { StatisticsApi } = await import('./statistics-api');

    await StatisticsApi.uploadVisitRecord('/post-board', '文章列表');

    expect(captured).toHaveLength(0);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('swallows a rejected post so page rendering is never blocked', async () => {
    globalThis.fetch = (async () => {
      throw new Error('network down');
    }) as typeof globalThis.fetch;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await expect(
      StatisticsApi.uploadVisitRecord('/post-board', '文章列表'),
    ).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
  });
});

describe('generateDeviceId', () => {
  beforeEach(() => {
    thumbmarkOptions.length = 0;
    vi.resetModules();
  });

  it('disables outbound logging and the collect beacon, and excludes UA-dependent components', async () => {
    await import('./statistics-api');

    expect(thumbmarkOptions).toEqual([
      {
        logging: false,
        collect_beacon: false,
        exclude: ['speech', 'system.useragent', 'system.browser'],
      },
    ]);
  });

  it('returns the thumbmark hash as the device id', async () => {
    const { StatisticsApi } = await import('./statistics-api');

    await expect(StatisticsApi.generateDeviceId()).resolves.toBe('device-abc');
  });

  it('computes the device id only once across repeated calls', async () => {
    const { StatisticsApi } = await import('./statistics-api');

    const first = await StatisticsApi.generateDeviceId();
    const second = await StatisticsApi.generateDeviceId();

    expect(thumbmarkGet).toHaveBeenCalledTimes(1);
    expect(first).toBe('device-abc');
    expect(second).toBe('device-abc');
  });

  it('retries after a failure, so a rejected get is not cached forever', async () => {
    thumbmarkGet.mockRejectedValueOnce(new Error('thumbmark get failed'));
    const { StatisticsApi } = await import('./statistics-api');

    await expect(StatisticsApi.generateDeviceId()).rejects.toThrow(
      'thumbmark get failed',
    );

    await expect(StatisticsApi.generateDeviceId()).resolves.toBe('device-abc');
    expect(thumbmarkGet).toHaveBeenCalledTimes(2);
  });

  it('retries after an empty thumbmark, so the guard is not bypassed by the memo', async () => {
    thumbmarkGet.mockResolvedValueOnce({ thumbmark: '' });
    const { StatisticsApi } = await import('./statistics-api');

    await expect(StatisticsApi.generateDeviceId()).rejects.toThrow(
      'empty device id',
    );

    await expect(StatisticsApi.generateDeviceId()).resolves.toBe('device-abc');
    expect(thumbmarkGet).toHaveBeenCalledTimes(2);
  });
});
