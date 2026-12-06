import { createServerFn } from '@tanstack/react-start';

export const ok = createServerFn({ method: 'GET' })
  .validator((data: unknown) => data)
  .handler(async () => 'ok');
