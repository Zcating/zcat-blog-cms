import * as start from '@tanstack/react-start';

export function makeServerFn() {
  return start.createServerFn({ method: 'GET' }).handler(async () => 'factory');
}

const enabled = true;

if (enabled) {
  const conditional = start
    .createServerFn({ method: 'GET' })
    .handler(async () => 'conditional');
  void conditional;
}

for (let index = 0; index < 1; index += 1) {
  const looped = start
    .createServerFn({ method: 'GET' })
    .handler(async () => 'loop');
  void looped;
}
