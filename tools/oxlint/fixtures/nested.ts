import { createServerFn } from '@tanstack/react-start';

export function makeServerFn() {
  return createServerFn({ method: 'GET' }).handler(async () => 'factory');
}

const enabled = true;

if (enabled) {
  const conditional = createServerFn({ method: 'GET' }).handler(
    async () => 'conditional',
  );
  void conditional;
}

for (let index = 0; index < 1; index += 1) {
  const looped = createServerFn({ method: 'GET' }).handler(async () => 'loop');
  void looped;
}
