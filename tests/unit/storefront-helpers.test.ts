import { describe, expect, it } from 'vitest';

import { checkoutErrors, phoneLooksValid } from '@/components/cart/checkout-form';
import { pageNumbers } from '@/components/catalog/shop-browser';
import { timelineSteps } from '@/components/orders/order-timeline';
import { maskPhone } from '@/components/orders/use-order-lookup';
import { swatchFor, UNKNOWN_SWATCH } from '@/lib/catalog/colours';
import { policySections } from '@/lib/policies';

describe('pageNumbers', () => {
  it('shows first, last and neighbours with gaps', () => {
    expect(pageNumbers(1, 1)).toEqual([1]);
    expect(pageNumbers(1, 3)).toEqual([1, 2, 3]);
    expect(pageNumbers(6, 12)).toEqual([1, null, 5, 6, 7, null, 12]);
    expect(pageNumbers(12, 12)).toEqual([1, null, 11, 12]);
  });
});

describe('swatchFor', () => {
  it('matches whole names, then single words, else a neutral swatch', () => {
    expect(swatchFor('Navy')).toBe('#14213D');
    expect(swatchFor('Royal blue')).toBe('#1B3FA0');
    expect(swatchFor('Chartreuse')).toBe(UNKNOWN_SWATCH);
  });
});

describe('maskPhone', () => {
  it('hides the middle digits', () => {
    expect(maskPhone('01712345678')).toBe('017•••••678');
    expect(maskPhone('+8801712345678')).toBe('017•••••678');
  });
});

describe('checkoutErrors', () => {
  const ok = {
    name: 'Rahim Uddin',
    phone: '01712345678',
    email: '',
    addressLine: 'House 12, Road 4',
    deliveryInstructions: '',
    saveAddress: false,
  };
  const place = { divisionId: '6', districtId: '47', upazilaId: '10005' };

  it('accepts a complete guest order and Bangladeshi number formats', () => {
    expect(checkoutErrors(ok, place)).toEqual({});
    expect(phoneLooksValid('+880 1712-345678')).toBe(true);
    expect(phoneLooksValid('0171234567')).toBe(false);
  });

  it('flags every missing field', () => {
    expect(
      checkoutErrors(
        { ...ok, name: '', phone: '123', email: 'nope', addressLine: '' },
        { divisionId: '', districtId: '', upazilaId: '' },
      ),
    ).toEqual({ name: true, phone: true, email: true, area: true, addressLine: true });
  });
});

describe('timelineSteps', () => {
  const at = '2026-12-01T06:00:00.000Z';

  it('marks done, current and next steps', () => {
    const steps = timelineSteps({
      status: 'PROCESSING',
      timeline: [
        { status: 'PENDING', at },
        { status: 'CONFIRMED', at },
        { status: 'PROCESSING', at },
      ],
    } as Parameters<typeof timelineSteps>[0]);
    expect(steps.map((s) => s.state)).toEqual(['done', 'done', 'now', 'next', 'next']);
  });

  it('ends with an off-path status such as cancelled', () => {
    const steps = timelineSteps({
      status: 'CANCELLED',
      timeline: [
        { status: 'PENDING', at },
        { status: 'CANCELLED', at },
      ],
    } as Parameters<typeof timelineSteps>[0]);
    expect(steps.map((s) => s.label)).toEqual(['Pending', 'Cancelled']);
    expect(steps.at(-1)?.state).toBe('now');
  });

  it('shows a delivered order as complete', () => {
    const steps = timelineSteps({
      status: 'DELIVERED',
      timeline: [{ status: 'DELIVERED', at }],
    } as Parameters<typeof timelineSteps>[0]);
    expect(steps.every((s) => s.state === 'done')).toBe(true);
  });
});

describe('policySections', () => {
  const info = {
    rules: [
      { id: 'a', districtId: null, districtName: null, minOrderValue: 0, fee: 13_000 },
      { id: 'b', districtId: 47, districtName: 'Dhaka', minOrderValue: 0, fee: 8_000 },
    ],
    freeDeliveryThreshold: 300_000,
    contactEmail: 'help@shop.test',
    contactPhone: null,
    address: null,
  };

  it('fills live delivery fees and the free-delivery threshold', () => {
    const charges = policySections('delivery', info).find((s) => s.heading === 'Delivery charges');
    const text = charges?.parts.map((p) => p.text).join('');
    expect(text).toContain('Dhaka ৳80, Rest of Bangladesh ৳130');
    expect(text).toContain('৳3,000 or more ship free');
    expect(charges?.parts.some((p) => p.placeholder)).toBe(false);
  });

  it('uses the shop email and adds a contact section', () => {
    const sections = policySections('privacy', info);
    const choices = sections.find((s) => s.heading === 'Your choices');
    expect(choices?.parts.find((p) => p.text === 'help@shop.test')?.placeholder).toBeUndefined();
    expect(sections.at(-1)?.heading).toBe('Contact us');
  });

  it('keeps placeholders when the shop details are not available', () => {
    const sections = policySections('privacy', null);
    expect(sections.some((s) => s.parts.some((p) => p.text === '[contact email]'))).toBe(true);
  });

  it('says stock is reserved when the order is placed (D-03)', () => {
    const stock = policySections('terms', null).find((s) => s.heading === 'Stock');
    expect(stock?.parts[0]?.text).toMatch(/reserved for you when you place your order/);
  });
});
