import { createServerFn } from '@tanstack/react-start';

import { articleDetailResource, articleListResource } from './article-helpers';
import type { GetArticleDetailInput, GetArticleListInput } from './schemas';

export function passArticleListInput(
  data: unknown,
): GetArticleListInput | undefined {
  return data as GetArticleListInput | undefined;
}

export function passArticleDetailInput(data: unknown): GetArticleDetailInput {
  return data as GetArticleDetailInput;
}

export const getArticleList = createServerFn({ method: 'GET' })
  .validator(passArticleListInput)
  .handler(async ({ data }) => articleListResource.fetch(data));

export const getArticleDetail = createServerFn({ method: 'GET' })
  .validator(passArticleDetailInput)
  .handler(async ({ data }) => articleDetailResource.fetch(data));
