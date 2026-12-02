/** Staff, settings, reports and audit helpers for the admin pages (pure, unit tested). */
import type { paths } from '@/lib/api/schema';

import { parseTaka, takaInput } from './forms';

type Json<T> = T extends { content: { 'application/json': infer B } } ? B : never;

export type StaffList = Json<paths['/admin/staff']['get']['responses'][200]>;
export type StaffMember = StaffList['items'][number];
export type Permission = StaffMember['permissions'][number];
export type Preset = NonNullable<StaffMember['preset']>;
export type StaffActivity = Json<paths['/admin/staff/{id}/activity']['get']['responses'][200]>;
export type GeneralSettings = Json<paths['/admin/settings/general']['get']['responses'][200]>;
export type Kpis = Json<paths['/admin/reports/kpis']['get']['responses'][200]>;
export type SalesReport = Json<paths['/admin/reports/sales']['get']['responses'][200]>;
export type TopProducts = Json<paths['/admin/reports/top-products']['get']['responses'][200]>;
export type StockReport = Json<paths['/admin/reports/stock']['get']['responses'][200]>;
export type AuditPage = Json<paths['/admin/audit']['get']['responses'][200]>;
export type AuditEntry = AuditPage['items'][number];

type Result<T> = { error: string } | { body: T };

export const PERMISSION_TEXT: Record<Permission, string> = {
  PRODUCTS_MANAGE: 'Manage products',
  STOCK_MANAGE: 'Manage stock',
  ORDERS_VIEW: 'View orders',
  ORDERS_UPDATE: 'Update orders',
  ORDERS_CREATE_MANUAL: 'Create manual orders',
  CUSTOMERS_VIEW_FULL: 'View customers (full: phone and address)',
  CUSTOMERS_VIEW_LIMITED: 'View customers (limited: name and orders)',
  COURIERS_MANAGE: 'Manage couriers',
  REPORTS_FULL: 'Reports (full, with money)',
  REPORTS_LIMITED: 'Reports (limited: counts and stock)',
  REFUNDS_MANAGE: 'Record refunds',
  STAFF_MANAGE: 'Manage staff and see the audit log',
  SETTINGS_MANAGE: 'Manage settings',
  OFFERS_MANAGE: 'Manage offers and coupons',
  REVIEWS_MANAGE: 'Moderate reviews',
};

/** The order permissions are shown in on the staff page, grouped like the PRD matrix. */
export const PERMISSION_ORDER: Permission[] = [
  'ORDERS_VIEW',
  'ORDERS_UPDATE',
  'ORDERS_CREATE_MANUAL',
  'COURIERS_MANAGE',
  'REFUNDS_MANAGE',
  'CUSTOMERS_VIEW_LIMITED',
  'CUSTOMERS_VIEW_FULL',
  'PRODUCTS_MANAGE',
  'STOCK_MANAGE',
  'OFFERS_MANAGE',
  'REVIEWS_MANAGE',
  'REPORTS_LIMITED',
  'REPORTS_FULL',
  'STAFF_MANAGE',
  'SETTINGS_MANAGE',
];

export const PRESET_TEXT: Record<Preset, string> = {
  ORDER_STAFF: 'Order staff',
  INVENTORY_STAFF: 'Inventory staff',
};

/** Toggles a permission in a list, keeping the order stable. */
export function togglePermission(
  current: readonly Permission[],
  permission: Permission,
  on: boolean,
): Permission[] {
  const set = new Set(current);
  if (on) set.add(permission);
  else set.delete(permission);
  return PERMISSION_ORDER.filter((p) => set.has(p));
}

export function buildNewStaffBody(form: {
  name: string;
  email: string;
  preset: string;
}): Result<{ name: string; email: string; preset: Preset }> {
  const name = form.name.trim();
  const email = form.email.trim().toLowerCase();
  if (name.length < 1 || name.length > 120) return { error: 'Enter their name.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Enter a valid email address.' };
  if (form.preset !== 'ORDER_STAFF' && form.preset !== 'INVENTORY_STAFF') {
    return { error: 'Choose a role.' };
  }
  return { body: { name, email, preset: form.preset } };
}

/** Words for audit actions; unknown actions show as they are. */
export const ACTION_TEXT: Record<string, string> = {
  'staff.session.login': 'Signed in',
  'staff.password.reset': 'Reset their password',
  'staff.password.change': 'Changed their password',
  'staff.two_factor.enable': 'Turned on two-step sign-in',
  'staff.two_factor.disable': 'Switched off two-step sign-in',
  'staff.two_factor.recovery_codes': 'Made new backup codes',
  'staff.two_factor.reset': 'Reset two-step sign-in',
  'staff.account.create': 'Created a staff account',
  'staff.account.update': 'Changed a staff account',
  'staff.account.deactivate': 'Switched an account off',
  'staff.account.reactivate': 'Switched an account back on',
  'staff.permission.change': 'Changed permissions',
  'staff.invite.send': 'Sent an invitation',
  'settings.general.update': 'Changed shop settings',
  'settings.delivery.update': 'Changed delivery fees',
  'order.status.change': 'Changed an order’s status',
  'order.payment_status.change': 'Changed a payment status',
  'order.manual.create': 'Created a manual order',
  'order.refund': 'Recorded a refund',
  'order.cash.received': 'Recorded cash received',
  'shipment.book': 'Booked a courier',
  'shipment.manual': 'Entered a tracking id',
  'variant.stock.adjust': 'Changed stock',
};

export function actionText(action: string): string {
  return ACTION_TEXT[action] ?? action;
}

/** Areas for the audit filter (action prefixes). */
export const AUDIT_AREAS = [
  { value: 'order', label: 'Orders' },
  { value: 'shipment', label: 'Shipping' },
  { value: 'product', label: 'Products' },
  { value: 'variant', label: 'Sizes and stock' },
  { value: 'customer', label: 'Customers' },
  { value: 'staff', label: 'Staff' },
  { value: 'settings', label: 'Settings' },
] as const;

/* ---------- Settings ---------- */

export interface SettingsForm {
  shopName: string;
  contactPhone: string;
  contactEmail: string;
  address: string;
  whatsapp: string;
  codEnabled: boolean;
  customerOrderEmail: boolean;
  newOrderEmail: string;
  maxQtyPerVariant: string;
  maxItemsPerOrder: string;
  autoCancelHours: string;
  returnWindowDays: string;
  highValueThreshold: string;
  maxImageMb: string;
  courierMode: 'sandbox' | 'live';
}

/** 8801712345678 -> 01712345678 for the input box. */
function whatsappInput(stored: string | null): string {
  return stored ? `0${stored.slice(3)}` : '';
}

export function settingsToForm(s: GeneralSettings): SettingsForm {
  return {
    shopName: s['shop.name'],
    contactPhone: s['shop.contactPhone'] ?? '',
    contactEmail: s['shop.contactEmail'] ?? '',
    address: s['shop.address'] ?? '',
    whatsapp: whatsappInput(s['shop.whatsappNumber']),
    codEnabled: s['payments.codEnabled'],
    customerOrderEmail: s['notifications.customerOrderEmail'],
    newOrderEmail: s['notifications.newOrderEmail'] ?? '',
    maxQtyPerVariant: String(s['order.maxQtyPerVariant']),
    maxItemsPerOrder: String(s['order.maxItemsPerOrder']),
    autoCancelHours: String(s['orders.autoCancelHours']),
    returnWindowDays: String(s['orders.returnWindowDays']),
    highValueThreshold: takaInput(s['risk.highValueThreshold']),
    maxImageMb: String(s['uploads.maxImageBytes'] / 1_000_000),
    courierMode: s['courier.mode'],
  };
}

function whole(value: string, min: number, max: number): number | undefined {
  const v = value.trim();
  if (!/^\d+$/.test(v)) return undefined;
  const n = Number(v);
  return n >= min && n <= max ? n : undefined;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Checks the form and builds the full PATCH body. Unchanged values are ignored by the API. */
export function buildSettingsBody(form: SettingsForm): Result<GeneralSettings> {
  const name = form.shopName.trim();
  if (name.length < 1 || name.length > 80) return { error: 'Enter the shop name.' };
  const email = form.contactEmail.trim().toLowerCase();
  if (email && !EMAIL.test(email)) return { error: 'The contact email does not look right.' };
  const alerts = form.newOrderEmail.trim().toLowerCase();
  if (alerts && !EMAIL.test(alerts)) return { error: 'The new-order email does not look right.' };
  const wa = form.whatsapp.replace(/[\s-]/g, '');
  if (wa && !/^01[3-9]\d{8}$/.test(wa)) {
    return { error: 'Enter the WhatsApp number as a Bangladeshi mobile, e.g. 01712-345678.' };
  }
  const maxQty = whole(form.maxQtyPerVariant, 1, 100);
  const maxItems = whole(form.maxItemsPerOrder, 1, 500);
  const autoCancel = whole(form.autoCancelHours, 1, 720);
  const returnDays = whole(form.returnWindowDays, 0, 365);
  if (maxQty === undefined) return { error: 'Most of one size per order: 1 to 100.' };
  if (maxItems === undefined) return { error: 'Most items per order: 1 to 500.' };
  if (autoCancel === undefined) return { error: 'Auto-cancel after: 1 to 720 hours.' };
  if (returnDays === undefined) return { error: 'Return window: 0 to 365 days.' };
  const threshold = parseTaka(form.highValueThreshold);
  if (threshold === undefined)
    return { error: 'Enter the high-value amount in taka, or leave it blank.' };
  const mb = Number(form.maxImageMb.trim());
  if (!/^\d+(\.\d)?$/.test(form.maxImageMb.trim()) || mb < 0.1 || mb > 10) {
    return { error: 'Largest photo: 0.1 to 10 MB.' };
  }
  return {
    body: {
      'shop.name': name,
      'shop.contactPhone': form.contactPhone.trim() || null,
      'shop.contactEmail': email || null,
      'shop.address': form.address.trim() || null,
      'shop.whatsappNumber': wa ? `88${wa}` : null,
      'payments.codEnabled': form.codEnabled,
      'notifications.customerOrderEmail': form.customerOrderEmail,
      'notifications.newOrderEmail': alerts || null,
      'order.maxQtyPerVariant': maxQty,
      'order.maxItemsPerOrder': maxItems,
      'orders.autoCancelHours': autoCancel,
      'orders.returnWindowDays': returnDays,
      'risk.highValueThreshold': threshold,
      'uploads.maxImageBytes': Math.round(mb * 1_000_000),
      'courier.mode': form.courierMode,
    },
  };
}

/* ---------- Reports ---------- */

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;

/** A Bangladesh calendar day, YYYY-MM-DD. */
export function dhakaDay(at: Date, minusDays = 0): string {
  return new Date(at.getTime() + DHAKA_OFFSET_MS - minusDays * DAY_MS).toISOString().slice(0, 10);
}

export const RANGE_PRESETS = [
  { id: 'today', label: 'Today', days: 1 },
  { id: '7d', label: 'Last 7 days', days: 7 },
  { id: '30d', label: 'Last 30 days', days: 30 },
  { id: '90d', label: 'Last 90 days', days: 90 },
] as const;

export function presetRange(days: number, now = new Date()): { from: string; to: string } {
  return { from: dhakaDay(now, days - 1), to: dhakaDay(now) };
}

/** Checks a typed range: both dates, in order, at most 366 days (same rule as the API). */
export function checkRange(from: string, to: string): string | null {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  if (!re.test(from) || !re.test(to)) return 'Pick a start and end date.';
  const days = (Date.parse(to) - Date.parse(from)) / DAY_MS + 1;
  if (Number.isNaN(days) || days < 1) return 'The start date must be on or before the end date.';
  if (days > 366) return 'Pick at most 366 days.';
  return null;
}
