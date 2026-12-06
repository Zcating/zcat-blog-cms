import type { Page } from '@playwright/test';

const DEFAULT_TIMEOUT = 15000;

export async function waitForHydration(
  page: Page,
  timeout = DEFAULT_TIMEOUT,
): Promise<void> {
  try {
    await page.waitForFunction(
      () => {
        const root =
          document.querySelector('#cms-layout-content') ?? document.body;
        if (!root) {
          return false;
        }
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
        let node = walker.currentNode as Element | null;
        while (node) {
          const hasReactHandle = Object.keys(node).some(
            (key) =>
              key.startsWith('__reactFiber$') ||
              key.startsWith('__reactProps$'),
          );
          if (hasReactHandle) {
            return true;
          }
          node = walker.nextNode() as Element | null;
        }
        return false;
      },
      undefined,
      { timeout },
    );
  } catch {
    throw new Error(
      `waitForHydration timed out after ${timeout}ms: no element inside ` +
        '#cms-layout-content (or <body> on the public /login page) carries a ' +
        'React fiber/props handle, so the page never hydrated and ' +
        'interactions would be dropped.',
    );
  }
}
