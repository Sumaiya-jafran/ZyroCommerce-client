/**
 * Types and pure helpers for the admin coupon form (A-102). The API checks everything again;
 * these give quicker, clearer messages. Times are in Bangladesh time, like offers (A-100).
 */
import type { paths } from '@/lib/api/schema';
import { formatTaka } from '@/lib/money';

import { parseTaka, takaInput } from './forms';
import { fromDhakaInput, toDhakaInput } from './offers';

type Json<T> = T extends { content: { 'application/json': infer B } } ? B : never;

export type AdminCoupon = Json<paths['/admin/coupons/{id}']['get']['responses'][200]>;
export type AdminCouponList = Json<paths['/admin/coupons']['get']['responses'][200]>;
export type CouponType = AdminCoupon['type'];
export type CouponState = AdminCoupon['state'];
export type CouponBody = NonNullable<
  paths['/admin/coupons']['post']['requestBody']
>['content']['application/json'];

export const COUPON_STATE_TEXT: Record<CouponState, string> = {
  ACTIVE: 'Active',
  SCHEDULED: 'Scheduled',
  EXPIRED: 'Expired',
  USED_UP: 'Used up',
  DISABLED: 'Switched off',
};

export const COUPON_CODE = /^[A-Z0-9][A-Z0-9-]{2,29}$/;

export interface CouponForm {
  code: string;
  description: string;
  type: CouponType;
  percentOff: string;
  amountOff: string;
  maxDiscount: string;
  minOrder: string;
  startsAt: string;
  endsAt: string;
  usageLimit: string;
  /** Blank means no limit. */
  perCustomerLimit: string;
}

export function emptyCouponForm(now: Date = new Date()): CouponForm {
  return {
    code: '',
    description: '',
    type: 'PERCENT',
    percentOff: '10',
    amountOff: '',
    maxDiscount: '',
    minOrder: '',
    startsAt: toDhakaInput(now.toISOString()),
    endsAt: '',
    usageLimit: '',
    perCustomerLimit: '1',
  };
}

export function couponToForm(c: AdminCoupon): CouponForm {
  return {
    code: c.code,
    description: c.description ?? '',
    type: c.type,
    percentOff: c.percentOff === null ? '' : String(c.percentOff),
    amountOff: takaInput(c.amountOff),
    maxDiscount: takaInput(c.maxDiscount),
    minOrder: c.minOrder === 0 ? '' : takaInput(c.minOrder),
    startsAt: toDhakaInput(c.startsAt),
    endsAt: c.endsAt ? toDhakaInput(c.endsAt) : '',
    usageLimit: c.usageLimit === null ? '' : String(c.usageLimit),
    perCustomerLimit: c.perCustomerLimit === null ? '' : String(c.perCustomerLimit),
  };
}

function count(value: string): number | null | undefined {
  const v = value.trim();
  if (v === '') return null;
  if (!/^\d+$/.test(v)) return undefined;
  const n = Number(v);
  return n >= 1 && n <= 1_000_000 ? n : undefined;
}

/** Checks the form and builds the request body, or explains the first problem. */
export function couponBody(form: CouponForm): { error: string } | { body: CouponBody } {
  const code = form.code.trim().toUpperCase();
  if (!COUPON_CODE.test(code)) {
    return { error: 'Code: 3 to 30 letters, numbers or dashes, e.g. WINTER10.' };
  }
  const startsAt = fromDhakaInput(form.startsAt);
  if (!startsAt) return { error: 'Choose when the code starts working.' };
  const endsAt = form.endsAt.trim() ? fromDhakaInput(form.endsAt) : null;
  if (form.endsAt.trim() && !endsAt)
    return { error: 'End: choose a date and time, or leave it empty.' };
  if (endsAt && endsAt <= startsAt) return { error: 'The code must end after it starts.' };
  const minOrder = form.minOrder.trim() ? parseTaka(form.minOrder) : 0;
  if (minOrder === null || minOrder === undefined) {
    return { error: 'Minimum order: an amount in taka, or leave it empty.' };
  }
  const usageLimit = count(form.usageLimit);
  const perCustomerLimit = count(form.perCustomerLimit);
  if (usageLimit === undefined || perCustomerLimit === undefined) {
    return { error: 'Limits: whole numbers, or leave them empty for no limit.' };
  }

  const rule: Partial<CouponBody> = {};
  if (form.type === 'PERCENT') {
    const v = form.percentOff.trim();
    const percentOff = /^\d+$/.test(v) ? Number(v) : NaN;
    if (!(percentOff >= 1 && percentOff <= 90)) {
      return { error: 'Percentage off: a whole number from 1 to 90.' };
    }
    const maxDiscount = form.maxDiscount.trim() ? parseTaka(form.maxDiscount) : null;
    if (maxDiscount === undefined || maxDiscount === 0) {
      return { error: 'Most it can take off: an amount in taka, or leave it empty.' };
    }
    Object.assign(rule, { percentOff, maxDiscount, amountOff: null });
  } else {
    const amountOff = parseTaka(form.amountOff);
    if (!amountOff) return { error: 'Amount off: an amount in taka, e.g. 200.' };
    if (minOrder > 0 && amountOff > minOrder) {
      return { error: 'The amount off cannot be more than the minimum order.' };
    }
    Object.assign(rule, { amountOff, percentOff: null, maxDiscount: null });
  }

  return {
    body: {
      code,
      description: form.description.trim() || null,
      type: form.type,
      ...rule,
      minOrder,
      startsAt,
      endsAt,
      usageLimit,
      perCustomerLimit,
    },
  };
}

/** "10% off (up to ৳300)" or "৳200 off", plus the minimum order. */
export function couponSummary(
  c: Pick<AdminCoupon, 'type' | 'percentOff' | 'amountOff' | 'maxDiscount' | 'minOrder'>,
): string {
  const off =
    c.type === 'PERCENT'
      ? `${String(c.percentOff)}% off${c.maxDiscount ? ` (up to ${formatTaka(c.maxDiscount)})` : ''}`
      : `${formatTaka(c.amountOff ?? 0)} off`;
  return c.minOrder > 0 ? `${off} on orders of ${formatTaka(c.minOrder)} or more` : off;
}
