import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { ResponseValidationError } from './envelope';
import {
  defineBackendResource,
  type FetchOptions,
} from './define-backend-resource';

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

const env = { resolveBaseUrl: () => 'http://backend.local/api' };

function makeFetch(
  responder: (input: string | URL, init?: RequestInit) => Response,
) {
  return vi.fn(responder) as unknown as NonNullable<FetchOptions['fetch']>;
}

describe('defineBackendResource', () => {
  it('builds the path and query from the parsed input', async () => {
    let capturedUrl = '';
    const fetchImpl = makeFetch((input) => {
      capturedUrl = String(input);
      return jsonResponse({ code: '0000', message: 'ok', data: { id: 3 } });
    });
    const resource = defineBackendResource({
      input: z.object({
        id: z.coerce.number().int().default(1),
        order: z.string().default('latest'),
      }),
      path: (params) => `/items/${params.id}`,
      query: (params) => ({ order: params.order }),
      output: z.object({ id: z.number().int() }),
    });

    const result = await resource.fetch({ id: '3' }, { env, fetch: fetchImpl });

    expect(result).toEqual({ id: 3 });
    expect(capturedUrl).toBe('http://backend.local/api/items/3?order=latest');
  });

  it('applies input defaults when a list endpoint receives undefined', async () => {
    let capturedUrl = '';
    const fetchImpl = makeFetch((input) => {
      capturedUrl = String(input);
      return jsonResponse({ code: '0000', message: 'ok', data: [] });
    });
    const resource = defineBackendResource({
      input: z.object({ page: z.coerce.number().default(1) }),
      path: () => '/items',
      query: (params) => ({ page: params.page }),
      output: z.array(z.number()),
    });

    await resource.fetch(undefined, { env, fetch: fetchImpl });

    expect(capturedUrl).toBe('http://backend.local/api/items?page=1');
  });

  it('parses the input exactly once', async () => {
    const refineSpy = vi.fn(() => true);
    const fetchImpl = makeFetch(() =>
      jsonResponse({ code: '0000', message: 'ok', data: { ok: true } }),
    );
    const resource = defineBackendResource({
      input: z.object({ page: z.coerce.number().default(1) }).refine(refineSpy),
      path: () => '/items',
      query: (params) => ({ page: params.page }),
      output: z.object({ ok: z.boolean() }),
    });

    await resource.fetch({ page: 2 }, { env, fetch: fetchImpl });

    expect(refineSpy).toHaveBeenCalledTimes(1);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid input before issuing a request', async () => {
    const fetchImpl = makeFetch(() => jsonResponse({}));
    const resource = defineBackendResource({
      input: z.object({ id: z.string() }),
      path: (params) => `/items/${params.id}`,
      output: z.unknown(),
    });

    await expect(
      resource.fetch({ id: 1 }, { env, fetch: fetchImpl }),
    ).rejects.toBeInstanceOf(z.ZodError);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('rejects null input instead of treating it as an empty object', async () => {
    const fetchImpl = makeFetch(() => jsonResponse({}));
    const resource = defineBackendResource({
      input: z.object({ id: z.string() }),
      path: (params) => `/items/${params.id}`,
      output: z.unknown(),
    });

    await expect(
      resource.fetch(null, { env, fetch: fetchImpl }),
    ).rejects.toThrow(/received null/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('injects a custom env and fetch implementation', async () => {
    let capturedUrl = '';
    const fetchImpl = makeFetch((input) => {
      capturedUrl = String(input);
      return jsonResponse({ code: '0000', message: 'ok', data: null });
    });
    const resource = defineBackendResource({
      input: z.object({}),
      path: () => '/items',
      output: z.unknown(),
    });

    await resource.fetch(undefined, {
      env: { resolveBaseUrl: () => 'http://other.local/api' },
      fetch: fetchImpl,
    });

    expect(capturedUrl).toBe('http://other.local/api/items');
  });

  it('throws ResponseValidationError when the output does not match', async () => {
    const fetchImpl = makeFetch(() =>
      jsonResponse({ code: '0000', message: 'ok', data: { a: 'nope' } }),
    );
    const resource = defineBackendResource({
      input: z.object({}),
      path: () => '/items',
      output: z.object({ a: z.number() }),
    });

    await expect(
      resource.fetch(undefined, { env, fetch: fetchImpl }),
    ).rejects.toBeInstanceOf(ResponseValidationError);
  });
});
