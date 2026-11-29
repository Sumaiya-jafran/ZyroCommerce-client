import type { paths } from '@/lib/api/schema';

import { formatTaka } from './money';

type Json<P extends keyof paths> = paths[P]['get'] extends {
  responses: { 200: { content: { 'application/json': infer T } } };
}
  ? T
  : never;

export type PublicOffer = Json<'/offers'>['items'][number];
export type OfferPage = Json<'/offers/{slug}'>;
/** The offer summary carried by product cards, product pages and cart lines. */
export type OfferSummary = Pick<
  PublicOffer,
  | 'slug'
  | 'title'
  | 'type'
  | 'percentOff'
  | 'buyQty'
  | 'getQty'
  | 'getPercentOff'
  | 'bundleSize'
  | 'bundlePrice'
  | 'endsAt'
>;

/**
 * A short label for an offer's rule, e.g. "50% off", "Buy 1 get 1 free", "Any 2 for ৳2,500".
 * Display only: the API works out every discount (A-97).
 */
export function offerLabel(offer: OfferSummary): string {
  switch (offer.type) {
    case 'PERCENT_OFF':
      return `${String(offer.percentOff ?? 0)}% off`;
    case 'BOGO': {
      const buy = String(offer.buyQty ?? 1);
      const get = String(offer.getQty ?? 1);
      return offer.getPercentOff === 100
        ? `Buy ${buy} get ${get} free`
        : `Buy ${buy} get ${get} at ${String(offer.getPercentOff ?? 0)}% off`;
    }
    case 'BUNDLE':
      return `Any ${String(offer.bundleSize ?? 2)} for ${formatTaka(offer.bundlePrice ?? 0)}`;
  }
}

/** How the rule works, in one sentence for the offer page and cart. */
export function offerHowTo(offer: OfferSummary): string {
  switch (offer.type) {
    case 'PERCENT_OFF':
      return `${String(offer.percentOff ?? 0)}% comes off every jersey in this offer.`;
    case 'BOGO': {
      const group = (offer.buyQty ?? 1) + (offer.getQty ?? 1);
      return `Add ${String(group)} jerseys from this offer: the cheapest ${String(offer.getQty ?? 1)} ${
        offer.getPercentOff === 100 ? 'come free' : `get ${String(offer.getPercentOff ?? 0)}% off`
      }.`;
    }
    case 'BUNDLE':
      return `Add ${String(offer.bundleSize ?? 2)} different jerseys from this offer and pay ${formatTaka(
        offer.bundlePrice ?? 0,
      )} for them.`;
  }
}

export interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  done: boolean;
}

export function timeLeft(endsAt: string | Date, now: number): TimeLeft {
  const ms = Math.max(0, new Date(endsAt).getTime() - now);
  const total = Math.floor(ms / 1000);
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
    done: ms === 0,
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "3d 04:12:09", or "04:12:09" on the last day. */
export function formatTimeLeft(left: TimeLeft): string {
  const clock = `${pad(left.hours)}:${pad(left.minutes)}:${pad(left.seconds)}`;
  return left.days > 0 ? `${String(left.days)}d ${clock}` : clock;
}

/** Words for screen readers, e.g. "3 days, 4 hours and 12 minutes left". */
export function describeTimeLeft(left: TimeLeft): string {
  if (left.done) return 'Offer ended';
  const parts: string[] = [];
  if (left.days > 0) parts.push(`${String(left.days)} day${left.days === 1 ? '' : 's'}`);
  if (left.hours > 0) parts.push(`${String(left.hours)} hour${left.hours === 1 ? '' : 's'}`);
  parts.push(`${String(left.minutes)} minute${left.minutes === 1 ? '' : 's'}`);
  const last = parts.pop() ?? '';
  return `${parts.length > 0 ? `${parts.join(', ')} and ` : ''}${last} left`;
}
