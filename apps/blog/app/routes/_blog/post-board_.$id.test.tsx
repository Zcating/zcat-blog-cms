import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getArticleDetailMock } = vi.hoisted(() => ({
  getArticleDetailMock: vi.fn(),
}));

vi.mock('@blog/server/article', async () => {
  const actual = await vi.importActual<typeof import('@blog/server/article')>(
    '@blog/server/article',
  );
  return {
    ...actual,
    getArticleDetail: (...args: unknown[]) => getArticleDetailMock(...args),
  };
});

// --- import after mocks ---

import { ApiErrorException } from '@blog/server/errors';
import { decodeEnvelope } from '@blog/server/envelope';

import { loader } from './post-board_.$id';

const ARTICLE_DETAIL = {
  id: 42,
  title: '第四十二篇',
  excerpt: '摘要',
  content: '# 正文',
  createdAt: '2026-05-19T12:00:00.000Z',
  updatedAt: '2026-05-20T12:00:00.000Z',
  publishAt: '2026-05-21T12:00:00.000Z',
  articleAndArticleTags: [],
};

function apiErrorFromEnvelope(body: unknown): ApiErrorException {
  const decoded = decodeEnvelope(body);
  if (decoded.ok) throw new Error('envelope carried no error');
  return new ApiErrorException(decoded.error);
}

describe('route loader: /_blog/post-board/$id', () => {
  beforeEach(() => {
    getArticleDetailMock.mockReset();
    getArticleDetailMock.mockResolvedValue(ARTICLE_DETAIL);
  });

  it('forwards the raw URL id segment as a string, without coercing it to a number', async () => {
    const result = await loader({ params: { id: '42' } });

    expect(getArticleDetailMock).toHaveBeenCalledTimes(1);
    expect(getArticleDetailMock.mock.calls[0]?.[0]).toEqual({
      data: { id: '42' },
    });
    expect(result.article).toEqual(ARTICLE_DETAIL);
  });

  it('builds the JSON-LD payload from the article and omits any image field', async () => {
    const result = await loader({ params: { id: '42' } });

    expect(result.jsonLd).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: '第四十二篇',
      description: '摘要',
      datePublished: '2026-05-21T12:00:00.000Z',
      dateModified: '2026-05-20T12:00:00.000Z',
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': 'https://blog.zcat.example/post-board/42',
      },
    });
    expect(result.jsonLd).not.toHaveProperty('image');
  });

  it('rejects an id outside the id contract without calling the backend', async () => {
    await expect(loader({ params: { id: '4 2' } })).rejects.toMatchObject({
      isNotFound: true,
    });
    expect(getArticleDetailMock).not.toHaveBeenCalled();
  });

  it('rejects a missing id parameter without calling the backend', async () => {
    await expect(loader({ params: {} })).rejects.toMatchObject({
      isNotFound: true,
    });
    expect(getArticleDetailMock).not.toHaveBeenCalled();
  });

  it('turns the missing-article envelope the backend actually sends into a not-found, not a generic error', async () => {
    getArticleDetailMock.mockRejectedValue(
      apiErrorFromEnvelope({ code: 'ERR0007', message: '文章不存在' }),
    );

    const error = await loader({ params: { id: '999' } }).catch(
      (thrown: unknown) => thrown,
    );

    expect(error).toMatchObject({ isNotFound: true });
    expect(error).not.toBeInstanceOf(ApiErrorException);
    expect(getArticleDetailMock).toHaveBeenCalledTimes(1);
  });

  it('still serves a not-found after the backend rewords its message, because the code decides', async () => {
    getArticleDetailMock.mockRejectedValue(
      apiErrorFromEnvelope({ code: 'ERR0007', message: '该文章已被移除' }),
    );

    const error = await loader({ params: { id: '999' } }).catch(
      (thrown: unknown) => thrown,
    );

    expect(error).toMatchObject({ isNotFound: true });
  });

  it('keeps a denied token as an error, because not-allowed is not does-not-exist', async () => {
    getArticleDetailMock.mockRejectedValue(
      apiErrorFromEnvelope({ code: 'ERR0002', message: '登录验证错误' }),
    );

    const error = await loader({ params: { id: '999' } }).catch(
      (thrown: unknown) => thrown,
    );

    expect(error).toBeInstanceOf(ApiErrorException);
    expect(error).not.toMatchObject({ isNotFound: true });
  });

  it('leaves a database fault as an error, so a real fault is not masked as a 404', async () => {
    getArticleDetailMock.mockRejectedValue(
      apiErrorFromEnvelope({ code: 'ERR0003', message: '数据库异常' }),
    );

    const error = await loader({ params: { id: '999' } }).catch(
      (thrown: unknown) => thrown,
    );

    expect(error).toBeInstanceOf(ApiErrorException);
    expect(error).not.toMatchObject({ isNotFound: true });
  });

  it('leaves an uncaught backend fault as an error, even when its message reads like a not-found', async () => {
    getArticleDetailMock.mockRejectedValue(
      apiErrorFromEnvelope({ code: 'ERR0006', message: '文章不存在' }),
    );

    const error = await loader({ params: { id: '999' } }).catch(
      (thrown: unknown) => thrown,
    );

    expect(error).toBeInstanceOf(ApiErrorException);
    expect(error).not.toMatchObject({ isNotFound: true });
  });
});
