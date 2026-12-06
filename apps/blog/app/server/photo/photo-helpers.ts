import { defineBackendResource } from '@blog/server/define-backend-resource';

import { GetPhotoListInputSchema, PhotoListSchema } from './schemas';

export const photoListResource = defineBackendResource({
  input: GetPhotoListInputSchema,
  path: () => '/blog/photo/list',
  query: (params) => ({ page: params.page, pageSize: params.pageSize }),
  output: PhotoListSchema,
});
