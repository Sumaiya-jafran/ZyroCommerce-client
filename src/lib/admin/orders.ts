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
  /** Local id of the line; one size can be on several lines with different prints. */
  id: string;
  variantId: string;
  label: string;
  price: number;
  stockQty: number;
  qty: number;
  /** Name and number printing for this product (R2-3); null when it is not offered. */
  printing: VariantHit['printing'];
  /** What staff typed to print; both empty = no printing. */
  printName: string;
  printNumber: string;
}

let lineCounter = 0;

/** True when the line has something to print. */
export function linePrinted(line: ManualLine): boolean {
  return line.printName.trim() !== '' || line.printNumber.trim() !== '';
}

/**
 * Adds a size to the order, or one more of it if its plain (unprinted) line is already there
 * (never above stock). A size whose line already has a print gets a new plain line.
 */
export function addLine(lines: readonly ManualLine[], hit: VariantHit): ManualLine[] {
  const existing = lines.find((l) => l.variantId === hit.variantId && !linePrinted(l));
  if (existing) return setLineQty(lines, existing.id, existing.qty + 1);
  if (hit.stockQty < 1) return [...lines];
  lineCounter += 1;
  return [
    ...lines,
    {
      id: `line-${String(lineCounter)}`,
      variantId: hit.variantId,
      label: `${hit.productName} · ${hit.size} · ${hit.colour}`,
      price: hit.price,
      stockQty: hit.stockQty,
      qty: 1,
      printing: hit.printing,
      printName: '',
      printNumber: '',
    },
  ];
}

/** Sets a line's quantity; 0 removes it. Clamped to the stock on hand. */
export function setLineQty(lines: readonly ManualLine[], id: string, qty: number): ManualLine[] {
  return lines.flatMap((l) => {
    if (l.id !== id) return [l];
    const next = Math.min(Math.max(Math.trunc(qty), 0), l.stockQty);
    return next === 0 ? [] : [{ ...l, qty: next }];
  });
}

/** Changes what is printed on a line. The server checks it against the product's limits. */
export function setLinePrint(
  lines: readonly ManualLine[],
  id: string,
  change: Partial<Pick<ManualLine, 'printName' | 'printNumber'>>,
): ManualLine[] {
  return lines.map((l) => (l.id === id ? { ...l, ...change } : l));
}

/** The item as the API takes it, with the print only when something is to be printed. */
export function manualItem(line: ManualLine): ManualOrderItem {
  if (!line.printing || !linePrinted(line)) return { variantId: line.variantId, qty: line.qty };
  const name = line.printName.trim();
  const number = line.printNumber.trim();
  return {
    variantId: line.variantId,
    qty: line.qty,
    print: { name: name === '' ? null : name, number: number === '' ? null : Number(number) },
  };
}

export interface ManualOrderItem {
  variantId: string;
  qty: number;
  print?: { name: string | null; number: number | null };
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
  items: ManualOrderItem[];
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
  const badNumber = lines.find(
    (l) => l.printing && l.printNumber.trim() !== '' && !/^\d{1,2}$/.test(l.printNumber.trim()),
  );
  if (badNumber) return { error: `The shirt number for ${badNumber.label} must be 0 to 99.` };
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
      items: lines.map(manualItem),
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

export type Shipment = AdminOrder['shipments'][number];
export type CourierList = Json<paths['/admin/couriers']['get']['responses'][200]>;
export type CourierOption = CourierList['items'][number];
export type TrackingStatus = Json<
  paths['/admin/shipments/{id}/mock-event']['post']['requestBody']
>['status'];

/** Words for the courier's tracking status (the API's own values). */
export const TRACKING_TEXT: Record<string, string> = {
  BOOKED: 'Booked, waiting for pickup',
  PICKED_UP: 'Picked up',
  IN_TRANSIT: 'On the way',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  DELIVERY_FAILED: 'Delivery failed',
  RETURNED: 'Returned to the shop',
  CANCELLED: 'Cancelled by the courier',
  NEEDS_ATTENTION: 'Courier needs attention (on hold, partly delivered or unclear)',
};

export const BOOKING_TEXT: Record<Shipment['bookingStatus'], string> = {
  NOT_BOOKED: 'Not booked',
  QUEUED: 'Courier unreachable, retrying',
  BOOKED: 'Booked',
  FAILED: 'Booking failed',
  CANCELLED: 'Cancelled',
};

/** Statuses the test courier can act out, in the order a parcel goes through them. */
export const SIMULATE_STATUSES: TrackingStatus[] = [
  'PICKED_UP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
  'RETURNED',
];

/** The booking that counts now: queued or booked. Failed and cancelled ones are history. */
export function activeShipment(shipments: readonly Shipment[]): Shipment | null {
  return (
    shipments.find((s) => s.bookingStatus === 'QUEUED' || s.bookingStatus === 'BOOKED') ?? null
  );
}

/** Courier booking is for confirmed or packing orders without a live booking (server rule). */
export function canBookCourier(order: Pick<AdminOrder, 'status' | 'shipments'>): boolean {
  return (
    (order.status === 'CONFIRMED' || order.status === 'PROCESSING') &&
    activeShipment(order.shipments) === null
  );
}

/** A tracking id can be typed in until a parcel is booked, and also for a shipped or failed order. */
export function canEnterTracking(order: Pick<AdminOrder, 'status' | 'shipments'>): boolean {
  return (
    ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'FAILED'].includes(order.status) &&
    !order.shipments.some((s) => s.bookingStatus === 'BOOKED')
  );
}

export function buildManualTrackingBody(
  carrierName: string,
  trackingCode: string,
  markShipped: boolean,
): Result<{ carrierName: string; trackingCode: string; markShipped: boolean }> {
  const carrier = carrierName.trim();
  const code = trackingCode.trim();
  if (carrier.length < 2 || carrier.length > 60) return { error: 'Enter the courier’s name.' };
  if (code.length < 3 || code.length > 60)
    return { error: 'Enter the tracking id (3 to 60 characters).' };
  return { body: { carrierName: carrier, trackingCode: code, markShipped } };
}
