import { describe, expect, it } from 'vitest';

import {
  activeShipment,
  buildManualTrackingBody,
  canBookCourier,
  canEnterTracking,
  type Shipment,
} from '@/lib/admin/orders';

const ship = (over: Partial<Shipment> = {}): Shipment => ({
  id: '0190f6a8-0000-7000-8000-000000000009',
  courier: 'MOCK',
  carrier: 'Test courier',
  bookingStatus: 'BOOKED',
  consignmentId: 'MOCK-1',
  trackingCode: 'MOCK-1',
  trackingStatus: 'BOOKED',
  rawStatus: null,
  codAmount: 158_000,
  bookedAt: '2026-11-29T10:00:00.000Z',
  lastSyncedAt: null,
  createdAt: '2026-11-29T10:00:00.000Z',
  ...over,
});

describe('courier booking rules', () => {
  it('books only confirmed or packing orders without a live booking', () => {
    expect(canBookCourier({ status: 'CONFIRMED', shipments: [] })).toBe(true);
    expect(
      canBookCourier({ status: 'PROCESSING', shipments: [ship({ bookingStatus: 'FAILED' })] }),
    ).toBe(true);
    expect(canBookCourier({ status: 'PENDING', shipments: [] })).toBe(false);
    expect(
      canBookCourier({ status: 'CONFIRMED', shipments: [ship({ bookingStatus: 'QUEUED' })] }),
    ).toBe(false);
    expect(canBookCourier({ status: 'CONFIRMED', shipments: [ship()] })).toBe(false);
  });

  it('allows a typed tracking id while nothing is booked, also for shipped or failed orders', () => {
    expect(
      canEnterTracking({ status: 'CONFIRMED', shipments: [ship({ bookingStatus: 'QUEUED' })] }),
    ).toBe(true);
    expect(canEnterTracking({ status: 'SHIPPED', shipments: [] })).toBe(true);
    expect(canEnterTracking({ status: 'SHIPPED', shipments: [ship()] })).toBe(false);
    expect(canEnterTracking({ status: 'DELIVERED', shipments: [] })).toBe(false);
  });

  it('picks the queued or booked shipment as the live one', () => {
    const live = ship({ id: 'b' });
    expect(activeShipment([ship({ id: 'a', bookingStatus: 'CANCELLED' }), live])).toBe(live);
    expect(activeShipment([ship({ bookingStatus: 'FAILED' })])).toBeNull();
  });
});

describe('buildManualTrackingBody', () => {
  it('trims and checks the courier name and tracking id', () => {
    expect(buildManualTrackingBody(' Sundarban ', ' SB-1234 ', true)).toEqual({
      body: { carrierName: 'Sundarban', trackingCode: 'SB-1234', markShipped: true },
    });
    expect(buildManualTrackingBody('S', 'SB-1234', true)).toHaveProperty('error');
    expect(buildManualTrackingBody('Sundarban', 'SB', false)).toHaveProperty('error');
    expect(buildManualTrackingBody('Sundarban', 'x'.repeat(61), false)).toHaveProperty('error');
  });
});
