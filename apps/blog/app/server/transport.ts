import { ApiErrorException } from './errors';
import {
  decodeEnvelope,
  responseValidationError,
  type DataSchema,
} from './envelope';

export interface BackendEnv {
  resolveBaseUrl: () => string;
}

export type FetchLike = (
  input: string | URL,
  init?: RequestInit,
) => Promise<Response>;

const defaultFetch: FetchLike = (input, init) => fetch(input, init);

export interface GetJsonOptions<T> {
  path: string;
  env: BackendEnv;
  query?: Record<string, string | number | undefined>;
  dataSchema?: DataSchema<T>;
  fetch?: FetchLike;
}

function buildQueryString(
  query: Record<string, string | number | undefined>,
): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    parts.push(
      `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`,
    );
  }
  return parts.length === 0 ? '' : `?${parts.join('&')}`;
}

function resolveUrl(
  env: BackendEnv,
  path: string,
  query: Record<string, string | number | undefined> | undefined,
): string {
  const base = env.resolveBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const builtQuery = buildQueryString(query ?? {});
  const hasInlineQuery = normalizedPath.includes('?');
  return `${base}${normalizedPath}${
    builtQuery && !hasInlineQuery ? builtQuery : ''
  }`;
}

async function sendAndParse<T>(
  url: string,
  fetchImpl: FetchLike,
  dataSchema?: DataSchema<T>,
): Promise<T> {
  const response = await fetchImpl(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw responseValidationError('Backend response was not valid JSON', null, [
      { path: '<response>', message: 'invalid JSON body' },
    ]);
  }

  const decoded = decodeEnvelope<T>(body, dataSchema);
  if (!decoded.ok) {
    throw new ApiErrorException(decoded.error);
  }
  return decoded.data;
}

export async function getJson<T = unknown>(
  options: GetJsonOptions<T>,
): Promise<T> {
  const fetchImpl = options.fetch ?? defaultFetch;
  const url = resolveUrl(options.env, options.path, options.query);
  return sendAndParse<T>(url, fetchImpl, options.dataSchema);
}
