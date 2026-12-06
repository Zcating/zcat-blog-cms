import { createServerFn } from '@tanstack/react-start';

import { galleryDetailResource, galleryListResource } from './gallery-helpers';
import type { GetGalleryDetailInput, GetGalleryListInput } from './schemas';

export function passGalleryListInput(
  data: unknown,
): GetGalleryListInput | undefined {
  return data as GetGalleryListInput | undefined;
}

export function passGalleryDetailInput(data: unknown): GetGalleryDetailInput {
  return data as GetGalleryDetailInput;
}

export const getGalleryList = createServerFn({ method: 'GET' })
  .validator(passGalleryListInput)
  .handler(async ({ data }) => galleryListResource.fetch(data));

export const getGalleryDetail = createServerFn({ method: 'GET' })
  .validator(passGalleryDetailInput)
  .handler(async ({ data }) => galleryDetailResource.fetch(data));
