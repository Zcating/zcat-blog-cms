import { defineBackendResource } from '@blog/server/define-backend-resource';

import {
  GalleryDetailSchema,
  GalleryListSchema,
  GetGalleryDetailInputSchema,
  GetGalleryListInputSchema,
} from './schemas';

export const galleryListResource = defineBackendResource({
  input: GetGalleryListInputSchema,
  path: () => '/blog/gallery',
  query: (params) => ({ page: params.page, pageSize: params.pageSize }),
  output: GalleryListSchema,
});

export const galleryDetailResource = defineBackendResource({
  input: GetGalleryDetailInputSchema,
  path: (params) => `/blog/gallery/${params.id}`,
  output: GalleryDetailSchema,
});
