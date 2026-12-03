import { createServerFn } from '@tanstack/react-start';

import { photoListResource } from './photo-helpers';
import type { GetPhotoListInput } from './schemas';

export function passPhotoListInput(
  data: unknown,
): GetPhotoListInput | undefined {
  return data as GetPhotoListInput | undefined;
}

export const getPhotoList = createServerFn({ method: 'GET' })
  .validator(passPhotoListInput)
  .handler(async ({ data }) => photoListResource.fetch(data));
