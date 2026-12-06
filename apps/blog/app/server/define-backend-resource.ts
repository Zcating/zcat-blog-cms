import type { z } from 'zod';

import { resolveBackendApiUrl } from '@blog/server/env';
import {
  getJson,
  type BackendEnv,
  type FetchLike,
} from '@blog/server/transport';

export interface FetchOptions {
  env?: BackendEnv;
  fetch?: FetchLike;
}

export interface DefineBackendResourceOptions<TInput, TOutput> {
  path: (input: TInput) => string;
  query?: (input: TInput) => Record<string, string | number | undefined>;
  input: z.ZodType<TInput>;
  output: z.ZodType<TOutput>;
  env?: BackendEnv;
}

export interface BackendResource<TInput, TOutput> {
  fetch(rawInput: unknown, options?: FetchOptions): Promise<TOutput>;
}

const defaultEnv: BackendEnv = { resolveBaseUrl: resolveBackendApiUrl };

export function defineBackendResource<TInput, TOutput>(
  options: DefineBackendResourceOptions<TInput, TOutput>,
): BackendResource<TInput, TOutput> {
  const env = options.env ?? defaultEnv;

  return {
    async fetch(rawInput, fetchOptions = {}) {
      const input = options.input.parse(rawInput === undefined ? {} : rawInput);
      return getJson<TOutput>({
        path: options.path(input),
        query: options.query?.(input),
        dataSchema: options.output,
        env: fetchOptions.env ?? env,
        fetch: fetchOptions.fetch,
      });
    },
  };
}
