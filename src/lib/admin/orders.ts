/**
 * Types and pure helpers for the admin order and customer screens. The API checks everything
 * again and calculates every price; these only shape requests and labels.
 */
import type { paths } from '@/lib/api/schema';

import { parseTaka } from './forms';

type Json<T> = T extends { content: { 'application/json': infer B } } ? B : never;

export type AdminOrder = Json<paths['/admin/orders/{id}']['get']['responses'][200]>;
export type AdminOrderList = Json<paths['/admin/orders']['get']['responses'][200]>;
export type AdminOrderRow = AdminOrderList['items'][number];
export type OrderStatus = AdminOrder['status'];
export type PaymentStatus = AdminOrder['paymentStatus'];
export type VariantHit = Json<
  paths['/admin/orders/variant-search']['get']['responses'][200]
>['items'][number];
export type CustomerList = Json<paths['/admin/customers']['get']['responses'][200]>;
export type CustomerDetail = Json<paths['/admin/customers/{id}']['get']['responses'][200]>;

export const STAFF_STATUS_TEXT: Record<OrderStatus, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  PROCESSING: 'Packing',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  RETURNED: 'Returned',
  FAILED: 'Delivery failed',
  ON_HOLD: 'On hold',
};

export const STAFF_PAYMENT_TEXT: Record<PaymentStatus, string> = {
  UNPAID: 'Unpaid (COD)',
  PENDING: 'Payment pending',
  PAID: 'Paid',
  FAILED: 'Payment failed',
  REFUNDED: 'Refunded',
  PARTIALLY_REFUNDED: 'Partly refunded',
};

/** Button text for moving an order to a status. */
export const STATUS_ACTION: Record<OrderStatus, string> = {
  PENDING: 'Back to pending',
  CONFIRMED: 'Confirm',
  PROCESSING: 'Start packing',
  SHIPPED: 'Mark shipped',
  DELIVERED: 'Mark delivered',
  CANCELLED: 'Cancel order',
  RETURNED: 'Mark returned',
  FAILED: 'Delivery failed',
  ON_HOLD: 'Put on hold',
};

export const CHANNEL_TEXT: Record<AdminOrder['channel'], string> = {
  STOREFRONT: 'Website',
  MANUAL_PHONE: 'Phone order',
  MANUAL_WALK_IN: 'Walk-in',
};

export const RISK_TEXT: Record<string, string> = {
  NEW_PHONE: 'First order from this phone',
  HIGH_VALUE: 'High order value',
  VELOCITY: 'Several orders in 24 hours',
  DETAILS_MISMATCH: 'Name or district differs from earlier orders',
};

/** Statuses a bulk change can move orders to (A-18). */
export const BULK_TARGETS: OrderStatus[] = [
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'ON_HOLD',
  'CANCELLED',
];

export interface ManualLine {
  variantId: string;
  label: string;
  price: number;
  stockQty: number;
  qty: number;
}

/** Adds a size to the order, or one more of it if it is already there (never above stock). */
export function addLine(lines: readonly ManualLine[], hit: VariantHit): ManualLine[] {
  const existing = lines.find((l) => l.variantId === hit.variantId);
  if (existing) return setLineQty(lines, hit.variantId, existing.qty + 1);
  if (hit.stockQty < 1) return [...lines];
  return [
    ...lines,
    {
      variantId: hit.variantId,
      label: `${hit.productName} · ${hit.size} · ${hit.colour}`,
      price: hit.price,
      stockQty: hit.stockQty,
      qty: 1,
    },
  ];
}

/** Sets a line's quantity; 0 removes it. Clamped to the stock on hand. */
export function setLineQty(
  lines: readonly ManualLine[],
  variantId: string,
  qty: number,
): ManualLine[] {
  return lines.flatMap((l) => {
    if (l.variantId !== variantId) return [l];
    const next = Math.min(Math.max(Math.trunc(qty), 0), l.stockQty);
    return next === 0 ? [] : [{ ...l, qty: next }];
  });
}

export interface ManualOrderForm {
  channel: 'MANUAL_PHONE' | 'MANUAL_WALK_IN';
  name: string;
  phone: string;
  email: string;
  upazilaId: string;
  addressLine: string;
  deliveryInstructions: string;
}

export interface ManualOrderBody {
  idempotencyKey: string;
  channel: ManualOrderForm['channel'];
  name: string;
  phone: string;
  email?: string;
  upazilaId: number;
  addressLine: string;
  deliveryInstructions?: string;
  items: { variantId: string; qty: number }[];
  expectedTotal: number;
}

type Result<T> = { error: string } | { body: T };

export function buildManualOrderBody(
  form: ManualOrderForm,
  lines: readonly ManualLine[],
  expectedTotal: number | null,
  idempotencyKey: string,
): Result<ManualOrderBody> {
  if (lines.length === 0) return { error: 'Add at least one item.' };
  if (form.name.trim().length < 2) return { error: 'Enter the customer’s name.' };
  if (!/^(?:\+?880|0)?1[3-9]\d{8}$/.test(form.phone.replace(/[\s\-().]/g, ''))) {
    return { error: 'Enter a Bangladeshi mobile number, for example 01712-345678.' };
  }
  const email = form.email.trim();
  if (email !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'The email address does not look right.' };
  }
  if (form.upazilaId === '') return { error: 'Choose the division, district and upazila.' };
  if (form.addressLine.trim().length < 5) return { error: 'Enter the delivery address.' };
  if (expectedTotal === null) return { error: 'Wait for the total before placing the order.' };
  return {
    body: {
      idempotencyKey,
      channel: form.channel,
      name: form.name.trim(),
      phone: form.phone.trim(),
      ...(email ? { email } : {}),
      upazilaId: Number(form.upazilaId),
      addressLine: form.addressLine.trim(),
      ...(form.deliveryInstructions.trim()
        ? { deliveryInstructions: form.deliveryInstructions.trim() }
        : {}),
      items: lines.map((l) => ({ variantId: l.variantId, qty: l.qty })),
      expectedTotal,
    },
  };
}

export const REFUND_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'bkash', label: 'bKash' },
  { value: 'nagad', label: 'Nagad' },
  { value: 'bank', label: 'Bank transfer' },
] as const;
export type RefundMethod = (typeof REFUND_METHODS)[number]['value'];

export function buildRefundBody(
  amount: string,
  reason: string,
  method: RefundMethod,
  remaining: number,
): Result<{ amount: number; reason: string; method: RefundMethod }> {
  const paisa = parseTaka(amount);
  if (paisa === null || paisa === undefined || paisa === 0) {
    return { error: 'Enter the refund amount in taka.' };
  }
  if (paisa > remaining) return { error: 'That is more than is left to refund.' };
  if (reason.trim().length < 3) return { error: 'Say why the money is given back.' };
  return { body: { amount: paisa, reason: reason.trim(), method } };
}

export const dhakaDateTime = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Dhaka',
});
