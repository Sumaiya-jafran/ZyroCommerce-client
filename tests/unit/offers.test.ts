import { describe, expect, it } from 'vitest';

import {
  emptyOfferForm,
  fromDhakaInput,
  offerBody,
  toDhakaInput,
  type OfferForm,
} from '@/lib/admin/offers';
import {
  describeTimeLeft,
  formatTimeLeft,
  offerLabel,
  timeLeft,
  type OfferSummary,
} from '@/lib/offers';

const summary = (overrides: Partial<OfferSummary>): OfferSummary => ({
  slug: 'o',
  title: 'O',
  type: 'PERCENT_OFF',
  percentOff: null,
  buyQty: null,
  getQty: null,
  getPercentOff: null,
  bundleSize: null,
  bundlePrice: null,
  endsAt: '2026-12-31T18:00:00.000Z',
  ...overrides,
});

describe('offer labels', () => {
  it('names each type the way shoppers read it', () => {
    expect(offerLabel(summary({ percentOff: 50 }))).toBe('50% off');
    expect(offerLabel(summary({ type: 'BOGO', buyQty: 1, getQty: 1, getPercentOff: 100 }))).toBe(
      'Buy 1 get 1 free',
    );
    expect(offerLabel(summary({ type: 'BOGO', buyQty: 2, getQty: 1, getPercentOff: 50 }))).toBe(
      'Buy 2 get 1 at 50% off',
    );
    expect(offerLabel(summary({ type: 'BUNDLE', bundleSize: 3, bundlePrice: 400_000 }))).toBe(
      'Any 3 for ৳4,000',
    );
  });
});

describe('countdown maths', () => {
  const end = '2026-12-01T00:00:00.000Z';
  it('splits the time left and stops at zero', () => {
    const left = timeLeft(end, Date.parse('2026-11-28T21:47:51.000Z'));
    expect(left).toEqual({ days: 2, hours: 2, minutes: 12, seconds: 9, done: false });
    expect(formatTimeLeft(left)).toBe('2d 02:12:09');
    expect(describeTimeLeft(left)).toBe('2 days, 2 hours and 12 minutes left');
    expect(formatTimeLeft(timeLeft(end, Date.parse('2026-11-30T23:00:00.000Z')))).toBe('01:00:00');
    expect(timeLeft(end, Date.parse('2026-12-02T00:00:00.000Z')).done).toBe(true);
  });
});

describe('offer form', () => {
  it('reads and writes times as Bangladesh time, whatever the device zone', () => {
    expect(toDhakaInput('2026-12-31T18:00:00.000Z')).toBe('2027-01-01T00:00');
    expect(fromDhakaInput('2027-01-01T00:00')).toBe('2026-12-31T18:00:00.000Z');
    expect(fromDhakaInput('tomorrow')).toBeNull();
  });

  const base = (overrides: Partial<OfferForm>): OfferForm => ({
    ...emptyOfferForm(new Date('2026-11-29T09:00:00.000Z')),
    title: 'Year end sale',
    productIds: ['p1', 'p2'],
    ...overrides,
  });

  it('builds a percent-off body with only its own numbers', () => {
    const result = offerBody(base({ percentOff: '50' }));
    expect(result).toEqual({
      body: expect.objectContaining({
        type: 'PERCENT_OFF',
        percentOff: 50,
        startsAt: '2026-11-29T09:00:00.000Z',
        endsAt: '2026-12-06T09:00:00.000Z',
        description: null,
        productIds: ['p1', 'p2'],
      }) as unknown,
    });
    expect('body' in result && 'buyQty' in result.body).toBe(false);
  });

  it('explains what is wrong', () => {
    expect(offerBody(base({ title: 'x' }))).toEqual({
      error: 'Give the offer a title of at least 3 characters.',
    });
    expect(offerBody(base({ percentOff: '95' }))).toEqual({
      error: 'Percentage off: a whole number from 1 to 90.',
    });
    expect(offerBody(base({ endsAt: '2026-11-01T00:00' }))).toEqual({
      error: 'The offer must end after it starts.',
    });
    expect(offerBody(base({ productIds: [] }))).toEqual({ error: 'Add at least one product.' });
    expect(offerBody(base({ type: 'BUNDLE', bundleSize: '3', bundlePrice: '4000' }))).toEqual({
      error: 'A bundle of 3 needs at least 3 products.',
    });
  });

  it('turns a bundle price in taka into paisa', () => {
    const result = offerBody(base({ type: 'BUNDLE', bundleSize: '2', bundlePrice: '2,500' }));
    expect(result).toEqual({
      body: expect.objectContaining({ bundleSize: 2, bundlePrice: 250_000 }) as unknown,
    });
  });
});
