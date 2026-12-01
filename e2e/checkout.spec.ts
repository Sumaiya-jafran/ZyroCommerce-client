import { expect, test } from '@playwright/test';

import { DEMO_PRODUCT, placeGuestOrder, testPhone } from './helpers';

test('a guest places a Cash on Delivery order and finds it again by number and phone', async ({
  page,
  browser,
}) => {
  const phone = testPhone();
  const orderNumber = await placeGuestOrder(page, phone);
  await expect(page.getByRole('heading', { name: /Your order is in/ })).toBeVisible();
  await expect(page.getByText(/in cash when your parcel arrives/)).toBeVisible();

  // Later, on another device: no saved link, only the order number and phone.
  const other = await (await browser.newContext()).newPage();
  await other.goto('/orders/track');
  await other.getByLabel('Order number').fill(orderNumber.toLowerCase());
  await other.getByLabel('Mobile number').fill(phone);
  await other.getByRole('button', { name: 'Track order' }).click();
  await expect(other.getByRole('heading', { name: orderNumber })).toBeVisible();
  await expect(other.getByText('Order received').first()).toBeVisible();
});

test('a missing page shows the store 404 with a search', async ({ page }) => {
  const response = await page.goto('/this-page-does-not-exist');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'This page is offside.' })).toBeVisible();
  const search = page.getByRole('search', { name: 'Search jerseys' });
  await search.getByRole('searchbox').fill('rovers');
  await search.getByRole('searchbox').press('Enter');
  await page.waitForURL(/\/shop\?q=rovers/);
});

test('the page never scrolls sideways on the storefront pages', async ({ page }) => {
  for (const path of [
    '/',
    '/shop',
    `/products/${DEMO_PRODUCT}`,
    '/cart',
    '/checkout',
    '/orders/track',
    '/login',
    '/signup',
    '/policies/delivery',
  ]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
