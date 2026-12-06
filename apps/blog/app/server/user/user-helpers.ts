import { z } from 'zod';

import { defineBackendResource } from '@blog/server/define-backend-resource';

import { UserInfoSchema } from './schemas';

const EmptyInputSchema = z.object({});

export const userInfoResource = defineBackendResource({
  input: EmptyInputSchema,
  path: () => '/blog/user-info',
  output: UserInfoSchema,
});
