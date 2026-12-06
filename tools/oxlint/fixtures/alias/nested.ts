import { createServerFn as makeFn } from '@tanstack/react-start';

export function makeServerFn() {
  return makeFn({ method: 'GET' }).handler(async () => 'factory');
}

const enabled = true;

if (enabled) {
  const conditional = makeFn({ method: 'GET' }).handler(
    async () => 'conditional',
  );
  void conditional;
}

for (let index = 0; index < 1; index += 1) {
  const looped = makeFn({ method: 'GET' }).handler(async () => 'loop');
  void looped;
}
