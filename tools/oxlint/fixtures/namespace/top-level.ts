import * as start from '@tanstack/react-start';

export const ok = start
  .createServerFn({ method: 'GET' })
  .validator((data: unknown) => data)
  .handler(async () => 'ok');
