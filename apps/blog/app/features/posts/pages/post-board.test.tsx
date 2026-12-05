import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { useNavigateMock, useLoaderDataMock } = vi.hoisted(() => ({
  useNavigateMock: vi.fn(),
  useLoaderDataMock: vi.fn(),
}));

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>(
    '@tanstack/react-router',
  );
  return {
    ...actual,
    useNavigate: () => useNavigateMock,
    getRouteApi: () => ({ useLoaderData: useLoaderDataMock }),
    Link: (props: any) => {
      const { to, params, children, ...rest } = props;
      delete rest.preload;
      const href = Object.entries(params ?? {}).reduce(
        (path, [key, value]) => path.replace(`$${key}`, String(value)),
        to as string,
      );
      return (
        <a href={href} {...rest}>
          {children}
        </a>
      );
    },
  };
});

import { PostBoardPage } from './post-board';

const ARTICLE_7 = {
  id: 7,
  title: '第七篇',
  excerpt: '摘要七',
  content: '# 正文七',
  createByUserId: null,
  createdAt: '2026-05-19T12:00:00.000Z',
  updatedAt: '2026-05-19T12:00:00.000Z',
  publishAt: '2026-05-19T12:00:00.000Z',
  articleAndArticleTags: [],
};

const ARTICLE_8 = {
  id: 8,
  title: '第八篇',
  excerpt: '摘要八',
  content: '# 正文八',
  createByUserId: null,
  createdAt: '2026-05-20T12:00:00.000Z',
  updatedAt: '2026-05-20T12:00:00.000Z',
  publishAt: '2026-05-20T12:00:00.000Z',
  articleAndArticleTags: [],
};

function makePagination(data: unknown[], totalPages: number) {
  return {
    data,
    total: data.length,
    totalPages,
    page: 1,
    pageSize: 10,
  };
}

describe('PostBoardPage', () => {
  beforeEach(() => {
    useLoaderDataMock.mockReset();
    useNavigateMock.mockReset();
  });

  it('renders a link per article in order and the pagination controls', () => {
    useLoaderDataMock.mockReturnValue({
      pagination: makePagination([ARTICLE_7, ARTICLE_8], 4),
      page: 1,
    });

    render(<PostBoardPage />);

    const links = screen.getAllByRole('link');
    expect(links[0]?.getAttribute('href')).toBe('/post-board/7');
    expect(links[1]?.getAttribute('href')).toBe('/post-board/8');
    expect(screen.getByText('博客文章')).toBeInTheDocument();
    expect(screen.getByLabelText('Go to next page')).toBeInTheDocument();
    expect(screen.getByLabelText('Go to previous page')).toBeInTheDocument();
  });

  it('renders the empty state when there are no articles', () => {
    useLoaderDataMock.mockReturnValue({
      pagination: makePagination([], 0),
      page: 1,
    });

    render(<PostBoardPage />);

    expect(screen.getByText('还没有文章')).toBeInTheDocument();
    expect(
      screen.getByText('这里还没有已发布的文章，稍后再来看看吧。'),
    ).toBeInTheDocument();
    expect(screen.queryAllByRole('link')).toHaveLength(0);
    expect(screen.queryByLabelText('Go to next page')).toBeNull();
    expect(screen.queryByLabelText('Go to previous page')).toBeNull();
  });

  it('renders a single article without pagination controls', () => {
    useLoaderDataMock.mockReturnValue({
      pagination: makePagination([ARTICLE_7], 1),
      page: 1,
    });

    render(<PostBoardPage />);

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute('href')).toBe('/post-board/7');
    expect(screen.queryByLabelText('Go to next page')).toBeNull();
    expect(screen.queryByLabelText('Go to previous page')).toBeNull();
  });
});
