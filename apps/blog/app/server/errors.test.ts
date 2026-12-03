import { describe, expect, it } from 'vitest';

import { ApiErrorException, isNotFoundError } from './errors';

describe('ApiErrorException', () => {
  it('carries the api error and its message', () => {
    const thrown = new ApiErrorException({
      _tag: 'ValidationError',
      message: 'invalid',
    });

    expect(thrown).toBeInstanceOf(Error);
    expect(thrown).toBeInstanceOf(ApiErrorException);
    expect(thrown.message).toBe('invalid');
    expect(thrown.apiError).toEqual({
      _tag: 'ValidationError',
      message: 'invalid',
    });
  });
});

describe('isNotFoundError', () => {
  it('classifies an ApiErrorException tagged NotFound', () => {
    expect(
      isNotFoundError(
        new ApiErrorException({ _tag: 'NotFound', message: '文章不存在' }),
      ),
    ).toBe(true);
  });

  it('classifies by tag, so a reworded not-found message is still a not-found', () => {
    expect(
      isNotFoundError(
        new ApiErrorException({ _tag: 'NotFound', message: '该内容已被移除' }),
      ),
    ).toBe(true);
  });

  it('keeps a denied token out of the not-found classification', () => {
    expect(
      isNotFoundError(
        new ApiErrorException({ _tag: 'LoginError', message: '登录验证错误' }),
      ),
    ).toBe(false);
  });

  it.each(['DatabaseError', 'UnknownError'] as const)(
    'keeps the genuine fault %s out of the not-found classification',
    (tag) => {
      expect(
        isNotFoundError(new ApiErrorException({ _tag: tag, message: 'boom' })),
      ).toBe(false);
    },
  );

  it('ignores anything that is not an ApiErrorException', () => {
    expect(isNotFoundError(new Error('boom'))).toBe(false);
    expect(isNotFoundError(null)).toBe(false);
    expect(isNotFoundError(undefined)).toBe(false);
  });
});
