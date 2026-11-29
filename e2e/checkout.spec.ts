import { expect, test } from '@playwright/test';

import { placeGuestOrder, testPhone } from './helpers';

test('a guest places a Cash on Delivery order and finds it again by number and phone', async ({
  page,
  browser,
}) => {
  const phone = testPhone();
  const orderNumber = await placeGuestOrder(page, phone);
  await expect(page.getByRole('heading', { name: /Your order is placed/ })).toBeVisible();
  await expect(page.getByText('Pay on delivery (Cash on Delivery)')).toBeVisible();

  // Later, on another device: no saved link, only the order number and phone.
  const other = await (await browser.newContext()).newPage();
  await other.goto('/orders/track');
  await other.getByLabel('Order number').fill(orderNumber.toLowerCase());
  await other.getByLabel('Mobile number').fill(phone);
  await other.getByRole('button', { name: /find|track/i }).click();
  await expect(other.getByText(orderNumber)).toBeVisible();
  await expect(other.getByText('Order received').first()).toBeVisible();
});

test('the page never scrolls sideways on the product and checkout pages', async ({ page }) => {
  for (const path of ['/', '/shop', '/cart', '/checkout']) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
