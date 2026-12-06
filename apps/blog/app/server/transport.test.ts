import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { ApiErrorException } from './errors';
import { ResponseValidationError } from './envelope';
import { getJson, type BackendEnv, type FetchLike } from './transport';

const env: BackendEnv = {
  resolveBaseUrl: () => 'http://backend.local/api',
};

function makeFetch(
  responder: (input: string | URL, init?: RequestInit) => Response,
) {
  return vi.fn(responder) as unknown as FetchLike;
}

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('getJson', () => {
  it('returns the validated data of a success envelope', async () => {
    const result = await getJson<{ a: number }>({
      path: '/thing',
      env,
      fetch: makeFetch(() =>
        jsonResponse({ code: '0000', message: 'ok', data: { a: 1 } }),
      ),
      dataSchema: z.object({ a: z.number() }),
    });

    expect(result).toEqual({ a: 1 });
  });

  it('throws ResponseValidationError when the response is not valid JSON', async () => {
    const fetchImpl = makeFetch(
      () => new Response('not json', { status: 200 }),
    );

    await expect(
      getJson({ path: '/thing', env, fetch: fetchImpl }),
    ).rejects.toBeInstanceOf(ResponseValidationError);
  });

  it('throws ResponseValidationError when the envelope is missing', async () => {
    const fetchImpl = makeFetch(() => jsonResponse({ unexpected: true }));

    await expect(
      getJson({ path: '/thing', env, fetch: fetchImpl }),
    ).rejects.toBeInstanceOf(ResponseValidationError);
  });

  it('throws ResponseValidationError when the envelope is malformed', async () => {
    const fetchImpl = makeFetch(() =>
      jsonResponse({ code: 123, message: 'numeric' }),
    );

    await expect(
      getJson({ path: '/thing', env, fetch: fetchImpl }),
    ).rejects.toBeInstanceOf(ResponseValidationError);
  });

  it('throws ApiErrorException for a registered failure code', async () => {
    const fetchImpl = makeFetch(() =>
      jsonResponse({ code: 'ERR0007', message: 'missing' }),
    );

    await expect(
      getJson({ path: '/thing', env, fetch: fetchImpl }),
    ).rejects.toMatchObject({
      name: 'ApiErrorException',
      apiError: { _tag: 'NotFound', message: 'missing' },
    });
  });

  it('degrades an unknown failure code to UnknownError', async () => {
    const fetchImpl = makeFetch(() =>
      jsonResponse({ code: 'ERR9999', message: 'weird' }),
    );

    await expect(
      getJson({ path: '/thing', env, fetch: fetchImpl }),
    ).rejects.toMatchObject({
      name: 'ApiErrorException',
      apiError: { _tag: 'UnknownError', message: 'weird' },
    });
  });

  it('issues a GET with an Accept header', async () => {
    let capturedUrl = '';
    let capturedInit: RequestInit | undefined;
    const fetchImpl = makeFetch((input, init) => {
      capturedUrl = String(input);
      capturedInit = init;
      return jsonResponse({ code: '0000', message: 'ok', data: null });
    });

    await getJson({ path: '/thing', env, fetch: fetchImpl });

    expect(capturedUrl).toBe('http://backend.local/api/thing');
    expect(capturedInit?.method).toBe('GET');
    expect(new Headers(capturedInit?.headers).get('accept')).toBe(
      'application/json',
    );
  });
});
