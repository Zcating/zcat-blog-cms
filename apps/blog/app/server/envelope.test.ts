import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
  decodeEnvelope,
  mapResultCodeToTag,
  ResponseValidationError,
  responseValidationError,
} from './envelope';

const KNOWN_CODES = [
  ['ERR0001', 'RegisterError'],
  ['ERR0002', 'LoginError'],
  ['ERR0003', 'DatabaseError'],
  ['ERR0004', 'UploadError'],
  ['ERR0005', 'ValidationError'],
  ['ERR0006', 'UnknownError'],
  ['ERR0007', 'NotFound'],
] as const;

describe('decodeEnvelope', () => {
  it('unwraps the data payload of a success envelope', () => {
    expect(
      decodeEnvelope({ code: '0000', message: 'ok', data: { a: 1 } }),
    ).toEqual({ ok: true, data: { a: 1 } });
  });

  it('validates the data payload against the provided schema', () => {
    expect(
      decodeEnvelope(
        { code: '0000', message: 'ok', data: { a: 1 } },
        z.object({ a: z.number() }),
      ),
    ).toEqual({ ok: true, data: { a: 1 } });
  });

  it('reports the failing data path in the issues', () => {
    let caught: unknown;
    try {
      decodeEnvelope(
        { code: '0000', message: 'ok', data: { a: 'not a number' } },
        z.object({ a: z.number() }),
      );
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ResponseValidationError);
    expect(caught).toMatchObject({
      name: 'ResponseValidationError',
      issues: [{ path: 'data.a' }],
    });
  });

  it('rejects a malformed structure', () => {
    expect(() => decodeEnvelope({ message: 'no code' })).toThrow(
      ResponseValidationError,
    );
    expect(() => decodeEnvelope(null)).toThrow(ResponseValidationError);
    expect(() => decodeEnvelope('nope')).toThrow(ResponseValidationError);
  });

  it('rejects a non-string code', () => {
    expect(() =>
      decodeEnvelope({ code: 123, message: 'numeric', data: null }),
    ).toThrow(ResponseValidationError);
  });

  it('rejects a success envelope that carries no data', () => {
    expect(() => decodeEnvelope({ code: '0000', message: 'ok' })).toThrow(
      ResponseValidationError,
    );
  });

  it.each(KNOWN_CODES)('maps failure code %s to the %s tag', (code, tag) => {
    expect(decodeEnvelope({ code, message: 'boom' })).toEqual({
      ok: false,
      error: { _tag: tag, message: 'boom' },
    });
  });

  it('degrades an unregistered failure code to UnknownError', () => {
    expect(decodeEnvelope({ code: 'ERR9999', message: 'weird' })).toEqual({
      ok: false,
      error: { _tag: 'UnknownError', message: 'weird' },
    });
  });

  it('accepts a failure envelope without a data field', () => {
    expect(decodeEnvelope({ code: 'ERR0007', message: 'missing' })).toEqual({
      ok: false,
      error: { _tag: 'NotFound', message: 'missing' },
    });
  });

  it('never carries the envelope data payload into the failure', () => {
    const decoded = decodeEnvelope({
      code: 'ERR0003',
      message: '数据库异常',
      data: { password: 'hunter2' },
    });

    expect(decoded).toEqual({
      ok: false,
      error: { _tag: 'DatabaseError', message: '数据库异常' },
    });
    expect(JSON.stringify(decoded)).not.toContain('hunter2');
  });
});

describe('mapResultCodeToTag', () => {
  it('returns null for the success code', () => {
    expect(mapResultCodeToTag('0000')).toBeNull();
  });

  it('returns null for a code that is not registered', () => {
    expect(mapResultCodeToTag('ERR9999')).toBeNull();
  });
});

describe('responseValidationError', () => {
  it('carries the payload and the issues', () => {
    const error = responseValidationError('nope', { some: 'payload' }, [
      { path: 'data.x', message: 'bad' },
    ]);
    expect(error).toBeInstanceOf(ResponseValidationError);
    expect(error.payload).toEqual({ some: 'payload' });
    expect(error.issues).toEqual([{ path: 'data.x', message: 'bad' }]);
  });
});
