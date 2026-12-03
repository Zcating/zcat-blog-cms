import { z } from 'zod';

export const SUCCESS_CODE = '0000';

export const successEnvelopeSchema = z.object({
  code: z.literal(SUCCESS_CODE),
  message: z.string(),
  data: z.unknown(),
});

export const failureEnvelopeSchema = z.object({
  code: z.string().refine((code) => code !== SUCCESS_CODE),
  message: z.string(),
  data: z.unknown().optional(),
});

export const envelopeSchema = z.union([
  successEnvelopeSchema,
  failureEnvelopeSchema,
]);

export type Envelope<T> = {
  code: string;
  message: string;
  data: T;
};

export type EnvelopeIssue = {
  path: string;
  message: string;
};

export class ResponseValidationError extends Error {
  readonly code = 'ResponseValidationError';
  readonly name = 'ResponseValidationError';
  readonly payload: unknown;
  readonly issues: ReadonlyArray<EnvelopeIssue>;

  constructor(
    message: string,
    payload: unknown,
    issues: ReadonlyArray<EnvelopeIssue> = [],
  ) {
    super(message);
    this.payload = payload;
    this.issues = issues;
  }
}

export function responseValidationError(
  message: string,
  payload: unknown,
  issues: ReadonlyArray<EnvelopeIssue> = [],
): ResponseValidationError {
  return new ResponseValidationError(message, payload, issues);
}

export type DataSchema<T> = z.ZodType<T>;

export type ApiErrorTag =
  | 'LoginError'
  | 'RegisterError'
  | 'DatabaseError'
  | 'UploadError'
  | 'ValidationError'
  | 'NotFound'
  | 'UnknownError';

export interface ApiError {
  readonly _tag: ApiErrorTag;
  readonly message: string;
}

export function mapResultCodeToTag(code: string): ApiErrorTag | null {
  switch (code) {
    case 'ERR0001':
      return 'RegisterError';
    case 'ERR0002':
      return 'LoginError';
    case 'ERR0003':
      return 'DatabaseError';
    case 'ERR0004':
      return 'UploadError';
    case 'ERR0005':
      return 'ValidationError';
    case 'ERR0006':
      return 'UnknownError';
    case 'ERR0007':
      return 'NotFound';
    default:
      return null;
  }
}

export type DecodeEnvelopeResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiError };

function toIssues(
  issues: ReadonlyArray<z.core.$ZodIssue>,
  prefix = '',
): EnvelopeIssue[] {
  return issues.map((issue) => ({
    path: `${prefix}${issue.path.join('.')}`,
    message: issue.message,
  }));
}

export function decodeEnvelope<T>(
  payload: unknown,
  dataSchema?: DataSchema<T>,
): DecodeEnvelopeResult<T> {
  const structure = envelopeSchema.safeParse(payload);
  if (!structure.success) {
    throw responseValidationError(
      'Response envelope failed schema validation',
      payload,
      toIssues(structure.error.issues),
    );
  }

  if (structure.data.code !== SUCCESS_CODE) {
    return {
      ok: false,
      error: {
        _tag: mapResultCodeToTag(structure.data.code) ?? 'UnknownError',
        message: structure.data.message,
      },
    };
  }

  if (!dataSchema) {
    return { ok: true, data: structure.data.data as T };
  }

  const dataParsed = dataSchema.safeParse(structure.data.data);
  if (!dataParsed.success) {
    throw responseValidationError(
      'Response envelope failed schema validation',
      payload,
      toIssues(dataParsed.error.issues, 'data.'),
    );
  }

  return { ok: true, data: dataParsed.data };
}
