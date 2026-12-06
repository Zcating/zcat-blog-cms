import type { ApiError } from './envelope';

export class ApiErrorException extends Error {
  readonly code = 'ApiErrorException';
  readonly name = 'ApiErrorException';
  readonly apiError: ApiError;

  constructor(apiError: ApiError) {
    super(apiError.message);
    this.apiError = apiError;
  }
}

export function isNotFoundError(error: unknown): boolean {
  return (
    error instanceof ApiErrorException && error.apiError._tag === 'NotFound'
  );
}
