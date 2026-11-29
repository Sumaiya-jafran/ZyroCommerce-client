/**
 * Types and pure helpers for the admin offer forms (FR-R2-01). The API validates everything
 * again; these only give quicker, clearer messages. Times are entered in Bangladesh time
 * (UTC+6, no daylight saving), whatever the admin device's own time zone (A-100).
 */
import type { paths } from '@/lib/api/schema';

import { parseTaka, takaInput } from './forms';

type Json<T> = T extends { content: { 'application/json': infer B } } ? B : never;

export type AdminOffer = Json<paths['/admin/offers/{id}']['get']['responses'][200]>;
export type AdminOfferList = Json<paths['/admin/offers']['get']['responses'][200]>;
export type AdminOfferRow = AdminOfferList['items'][number];
export type OfferType = AdminOffer['type'];
export type OfferState = AdminOffer['state'];
export type OfferBody = NonNullable<
  paths['/admin/offers']['post']['requestBody']
>['content']['application/json'];

export const OFFER_TYPE_TEXT: Record<OfferType, string> = {
  PERCENT_OFF: 'Percent off (e.g. 50% off, year-end sale)',
  BOGO: 'Buy X, get Y (e.g. buy 1 get 1 free)',
  BUNDLE: 'Bundle of 2 or 3 products for a fixed price',
};

export const OFFER_STATE_TEXT: Record<OfferState, string> = {
  DRAFT: 'Draft',
  SCHEDULED: 'Scheduled',
  LIVE: 'Live',
  ENDED: 'Ended',
  ARCHIVED: 'Archived',
};

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** ISO time -> "2026-12-31T23:59" in Bangladesh time, for a datetime-local input. */
export function toDhakaInput(iso: string): string {
  return new Date(new Date(iso).getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 16);
}

/** "2026-12-31T23:59" typed as Bangladesh time -> ISO time, or null if it is not a time. */
export function fromDhakaInput(value: string): string | null {
  const m = LOCAL.exec(value.trim());
  if (!m) return null;
  const date = new Date(`${value.trim()}:00+06:00`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export interface OfferForm {
  title: string;
  slug: string;
  description: string;
  type: OfferType;
  percentOff: string;
  buyQty: string;
  getQty: string;
  getPercentOff: string;
  bundleSize: '2' | '3';
  bundlePrice: string;
  startsAt: string;
  endsAt: string;
  showInAnnouncementBar: boolean;
  showOnHomepage: boolean;
  announcementText: string;
  productIds: string[];
}

export function emptyOfferForm(now: Date): OfferForm {
  const start = toDhakaInput(now.toISOString());
  const end = toDhakaInput(new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString());
  return {
    title: '',
    slug: '',
    description: '',
    type: 'PERCENT_OFF',
    percentOff: '50',
    buyQty: '1',
    getQty: '1',
    getPercentOff: '100',
    bundleSize: '2',
    bundlePrice: '',
    startsAt: start,
    endsAt: end,
    showInAnnouncementBar: true,
    showOnHomepage: true,
    announcementText: '',
    productIds: [],
  };
}

export function offerToForm(offer: AdminOffer): OfferForm {
  return {
    title: offer.title,
    slug: offer.slug,
    description: offer.description ?? '',
    type: offer.type,
    percentOff: offer.percentOff === null ? '50' : String(offer.percentOff),
    buyQty: offer.buyQty === null ? '1' : String(offer.buyQty),
    getQty: offer.getQty === null ? '1' : String(offer.getQty),
    getPercentOff: offer.getPercentOff === null ? '100' : String(offer.getPercentOff),
    bundleSize: offer.bundleSize === 3 ? '3' : '2',
    bundlePrice: takaInput(offer.bundlePrice),
    startsAt: toDhakaInput(offer.startsAt),
    endsAt: toDhakaInput(offer.endsAt),
    showInAnnouncementBar: offer.showInAnnouncementBar,
    showOnHomepage: offer.showOnHomepage,
    announcementText: offer.announcementText ?? '',
    productIds: offer.products.map((p) => p.id),
  };
}

function whole(value: string, min: number, max: number): number | null {
  const v = value.trim();
  if (!/^\d+$/.test(v)) return null;
  const n = Number(v);
  return n >= min && n <= max ? n : null;
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Checks the form and builds the request body, or explains the first problem. */
export function offerBody(form: OfferForm): { error: string } | { body: OfferBody } {
  const title = form.title.trim();
  if (title.length < 3) return { error: 'Give the offer a title of at least 3 characters.' };
  const slug = form.slug.trim();
  if (slug && !SLUG.test(slug)) {
    return { error: 'Web address: use lower-case letters, numbers and hyphens.' };
  }
  const startsAt = fromDhakaInput(form.startsAt);
  const endsAt = fromDhakaInput(form.endsAt);
  if (!startsAt || !endsAt) return { error: 'Choose a start and an end date and time.' };
  if (endsAt <= startsAt) return { error: 'The offer must end after it starts.' };
  if (form.productIds.length === 0) return { error: 'Add at least one product.' };

  const rule: Partial<OfferBody> = {};
  if (form.type === 'PERCENT_OFF') {
    const percentOff = whole(form.percentOff, 1, 90);
    if (percentOff === null) return { error: 'Percentage off: a whole number from 1 to 90.' };
    rule.percentOff = percentOff;
  } else if (form.type === 'BOGO') {
    const buyQty = whole(form.buyQty, 1, 5);
    const getQty = whole(form.getQty, 1, 5);
    const getPercentOff = whole(form.getPercentOff, 1, 100);
    if (buyQty === null || getQty === null) {
      return { error: 'Buy and get: whole numbers from 1 to 5.' };
    }
    if (getPercentOff === null) {
      return { error: 'Discount on the extra items: 1 to 100 (100 means free).' };
    }
    Object.assign(rule, { buyQty, getQty, getPercentOff });
  } else {
    const bundleSize = form.bundleSize === '3' ? 3 : 2;
    const bundlePrice = parseTaka(form.bundlePrice);
    if (!bundlePrice) return { error: 'Bundle price: an amount in taka, e.g. 2500.' };
    if (form.productIds.length < bundleSize) {
      return {
        error: `A bundle of ${String(bundleSize)} needs at least ${String(bundleSize)} products.`,
      };
    }
    Object.assign(rule, { bundleSize, bundlePrice });
  }

  return {
    body: {
      title,
      ...(slug ? { slug } : {}),
      description: form.description.trim() || null,
      type: form.type,
      ...rule,
      startsAt,
      endsAt,
      showInAnnouncementBar: form.showInAnnouncementBar,
      showOnHomepage: form.showOnHomepage,
      announcementText: form.announcementText.trim() || null,
      productIds: form.productIds,
    },
  };
}
