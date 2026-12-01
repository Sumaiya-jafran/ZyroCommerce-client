import { expect, type Page } from '@playwright/test';

/** A product from the demo catalogue (`npm run db:seed` in the server repo). */
export const DEMO_PRODUCT = process.env.E2E_PRODUCT_SLUG ?? 'riverside-rovers-home-jersey-2026';

/** Admin sign-in for the admin tests. Set both in the environment; nothing is committed. */
export const ADMIN = {
  email: process.env.E2E_ADMIN_EMAIL ?? '',
  password: process.env.E2E_ADMIN_PASSWORD ?? '',
};

/** A fresh Bangladeshi mobile number per run, so the new-customer checks are predictable. */
export function testPhone(): string {
  return `017${String(Date.now()).slice(-8)}`;
}

/** Adds the first size in stock to the cart. */
export async function addFirstSizeToCart(page: Page): Promise<void> {
  await page.goto(`/products/${DEMO_PRODUCT}`);
  // Size buttons stay visible when sold out (labelled "…, sold out"); pick the first one in stock.
  await page
    .getByRole('radiogroup', { name: 'Size' })
    .locator('[role=radio]:not([aria-label$="sold out"])')
    .first()
    .click();
  await page
    .locator('.buyrow')
    .getByRole('button', { name: /^Add to cart/ })
    .click();
  await expect(page.getByRole('dialog', { name: 'Added to cart' })).toBeVisible();
}

/** Places a Cash on Delivery order as a guest and returns its order number. */
export async function placeGuestOrder(
  page: Page,
  phone: string,
  name = 'E2E Shopper',
): Promise<string> {
  await addFirstSizeToCart(page);
  await page.goto('/checkout');
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Mobile number').fill(phone);
  // Ids from the Bangladesh location table: Dhaka division, Dhaka district, Gulshan.
  await page.getByLabel('Division').selectOption('6');
  await page.getByLabel('District').selectOption('47');
  await page.getByLabel('Upazila or thana').selectOption('10005');
  await page.getByLabel('House, road and area').fill('House 1, Road 2, Gulshan');
  await expect(page.locator('aside')).not.toContainText('Choose your district');
  await page.getByRole('button', { name: /^Place order/ }).click();
  await page.waitForURL(/\/orders\/confirmed/);
  const orderNumber = (await page.locator('.onum strong').textContent())?.trim() ?? '';
  expect(orderNumber).toMatch(/^ZC-[0-9A-Z]{8}$/);
  return orderNumber;
}

export async function signInAdmin(page: Page): Promise<void> {
  await page.goto('/admin/login');
  await page.getByLabel('Email').fill(ADMIN.email);
  await page.getByLabel('Password').fill(ADMIN.password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL(/\/admin$/);
}
