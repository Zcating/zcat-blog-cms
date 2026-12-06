import { createServerFn as makeFn } from '@tanstack/react-start';

export const ok = makeFn({ method: 'GET' })
  .validator((data: unknown) => data)
  .handler(async () => 'ok');
