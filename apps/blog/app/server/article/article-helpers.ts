import { defineBackendResource } from '@blog/server/define-backend-resource';

import {
  ArticleDetailSchema,
  ArticleListSchema,
  GetArticleDetailInputSchema,
  GetArticleListInputSchema,
} from './schemas';

export const articleListResource = defineBackendResource({
  input: GetArticleListInputSchema,
  path: () => '/blog/article/list',
  query: (params) => ({
    page: params.page,
    pageSize: params.pageSize,
    order: params.order,
  }),
  output: ArticleListSchema,
});

export const articleDetailResource = defineBackendResource({
  input: GetArticleDetailInputSchema,
  path: (params) => `/blog/article/${params.id}`,
  output: ArticleDetailSchema,
});
