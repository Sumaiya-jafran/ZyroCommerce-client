import { expect, test } from '@playwright/test';

import { ADMIN, placeGuestOrder, signInAdmin, testPhone } from './helpers';

test.skip(!ADMIN.email || !ADMIN.password, 'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD');

test('staff confirm, book the test courier and follow the parcel to delivery and cash', async ({
  browser,
}) => {
  const shopper = await browser.newPage();
  const orderNumber = await placeGuestOrder(shopper, testPhone(), 'E2E Courier');

  const page = await browser.newPage();
  await signInAdmin(page);
  await page.goto('/admin/orders');
  await page.getByText(orderNumber).click();

  const call = page.getByRole('button', { name: 'Confirmed on the phone' });
  if (await call.isVisible()) {
    await call.click();
  } else {
    await page.getByRole('button', { name: 'Confirm', exact: true }).click();
    await page.getByRole('button', { name: 'Confirm now' }).click();
  }
  await expect(page.getByRole('heading', { name: 'Delivery' })).toBeVisible();

  await page.getByRole('button', { name: 'Book courier' }).click();
  await expect(page.getByText('Parcel booked with the courier.')).toBeVisible();
  for (const status of ['Picked up', 'Delivered']) {
    await page.getByRole('button', { name: status, exact: true }).click();
    await expect(page.getByText(`Courier update applied: ${status}.`)).toBeVisible();
  }
  await page.getByRole('button', { name: 'Cash received' }).click();
  await expect(page.getByText('Cash recorded. The order is paid.')).toBeVisible();

  await shopper.reload();
  await expect(shopper.getByRole('heading', { name: 'Order status' })).toBeVisible();
  await expect(shopper.getByText('Delivered').first()).toBeVisible();
});

test('reports, staff, settings and the audit log open for the admin', async ({ page }) => {
  await signInAdmin(page);
  await page.goto('/admin/reports');
  await expect(page.getByRole('heading', { name: 'Sold out and low stock' })).toBeVisible();
  await page.goto('/admin/staff');
  await expect(page.getByRole('heading', { name: 'Add a staff member' })).toBeVisible();
  await page.goto('/admin/settings');
  await expect(page.getByLabel('Shop name')).toBeVisible();
  await page.goto('/admin/audit');
  await expect(page.getByText('Signed in').first()).toBeVisible();
});
