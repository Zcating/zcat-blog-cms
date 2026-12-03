import { createServerFn } from '@tanstack/react-start';

import { userInfoResource } from './user-helpers';

export const getUserInfo = createServerFn({ method: 'GET' }).handler(async () =>
  userInfoResource.fetch(undefined),
);
