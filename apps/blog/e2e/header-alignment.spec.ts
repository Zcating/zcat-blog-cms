import { expect, test, type Page } from '@playwright/test';

const TOLERANCE = 0.5;

interface HeaderNavMetrics {
  navX: number;
  headerWidth: number;
}

async function measureHeaderNav(page: Page): Promise<HeaderNavMetrics> {
  const banner = page.getByRole('banner');
  await expect(banner).toBeVisible();

  const navList = banner.locator('ul').first();
  await expect(navList).toBeVisible();

  await page.evaluate(async () => {
    await document.fonts.ready;
  });

  return await navList.evaluate((list) => {
    const header = list.closest('header');
    if (!header) {
      throw new Error('the header element was not found');
    }
    return {
      navX: list.getBoundingClientRect().x,
      headerWidth: header.getBoundingClientRect().width,
    };
  });
}

function expectSamePosition(
  before: HeaderNavMetrics,
  after: HeaderNavMetrics,
): void {
  expect(Math.abs(after.navX - before.navX)).toBeLessThanOrEqual(TOLERANCE);
  expect(Math.abs(after.headerWidth - before.headerWidth)).toBeLessThanOrEqual(
    TOLERANCE,
  );
}

test('the header navigation does not move when the toolbox is opened from the home page', async ({
  page,
}) => {
  await page.goto('/');
  const before = await measureHeaderNav(page);

  await page.getByRole('banner').getByRole('link', { name: '工具箱' }).click();
  await expect(
    page.getByRole('banner').getByRole('link', { name: '工具箱' }),
  ).toHaveAttribute('aria-current', 'page');

  const after = await measureHeaderNav(page);

  expectSamePosition(before, after);
});

test('the header navigation does not move when the home page is opened from the toolbox', async ({
  page,
}) => {
  await page.goto('/toolbox');
  const before = await measureHeaderNav(page);

  await page.getByRole('banner').getByRole('link', { name: '首页' }).click();
  await expect(
    page.getByRole('banner').getByRole('link', { name: '首页' }),
  ).toHaveAttribute('aria-current', 'page');

  const after = await measureHeaderNav(page);

  expectSamePosition(before, after);
});

test('the header navigation keeps the same position on the home page and on the toolbox page', async ({
  page,
}) => {
  await page.goto('/');
  const home = await measureHeaderNav(page);

  await page.goto('/toolbox');
  const toolbox = await measureHeaderNav(page);

  expectSamePosition(home, toolbox);
});
