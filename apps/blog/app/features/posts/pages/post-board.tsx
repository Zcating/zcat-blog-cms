import { StaggerReveal, ZPagination, ZView } from '@zcat/ui';
import { Link, getRouteApi } from '@tanstack/react-router';
import { FileText } from 'lucide-react';

import { PaginatedListEmpty, usePageNavigation } from '@blog/common';

import { PostExcerptCard } from '../components/post-excerpt-card';

const routeApi = getRouteApi('/_blog/post-board');

export function PostBoardPage() {
  const { pagination, page } = routeApi.useLoaderData();
  const goToPage = usePageNavigation('/post-board');
  const isEmpty = pagination.data.length === 0;

  return (
    <ZView className="flex flex-col items-center overflow-x-hidden">
      <StaggerReveal
        className="max-w-4xl space-y-4"
        selector='[data-post-excerpt-card="true"]'
        direction="right"
      >
        <ZView data-post-excerpt-card="true" className="text-2xl font-bold">
          博客文章
        </ZView>
        {isEmpty ? (
          <PaginatedListEmpty
            icon={<FileText className="size-12" />}
            title="还没有文章"
            description="这里还没有已发布的文章，稍后再来看看吧。"
          />
        ) : (
          <>
            {pagination.data.map((article) => (
              <Link
                data-post-excerpt-card="true"
                key={article.id.toString()}
                to="/post-board/$id"
                params={{ id: String(article.id) }}
                preload="intent"
                className="block"
              >
                <PostExcerptCard value={article} />
              </Link>
            ))}

            <ZPagination
              page={page}
              totalPages={pagination.totalPages}
              onPageChange={goToPage}
            />
          </>
        )}
      </StaggerReveal>
    </ZView>
  );
}
