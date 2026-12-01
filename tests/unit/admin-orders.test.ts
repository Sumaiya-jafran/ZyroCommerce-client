import { describe, expect, it } from 'vitest';

import {
  addLine,
  buildManualOrderBody,
  buildRefundBody,
  manualItem,
  setLineQty,
  setLinePrint,
  type ManualOrderForm,
  type VariantHit,
} from '@/lib/admin/orders';

const hit = (over: Partial<VariantHit> = {}): VariantHit => ({
  variantId: '0190f6a8-0000-7000-8000-000000000001',
  productName: 'Riverside Rovers Home',
  sku: 'RR-M',
  size: 'M',
  colour: 'Blue',
  price: 150_000,
  stockQty: 2,
  printing: null,
  ...over,
});

const form: ManualOrderForm = {
  channel: 'MANUAL_PHONE',
  name: 'Rahim Uddin',
  phone: '01712-345678',
  email: '',
  upazilaId: '10001',
  addressLine: 'House 12, Road 5',
  deliveryInstructions: '',
};

describe('manual order lines', () => {
  it('adds a size once, counts repeats, and never goes above stock', () => {
    let lines = addLine([], hit());
    lines = addLine(lines, hit());
    lines = addLine(lines, hit());
    expect(lines).toEqual([
      expect.objectContaining({ qty: 2, label: 'Riverside Rovers Home · M · Blue' }),
    ]);
    expect(addLine([], hit({ stockQty: 0 }))).toEqual([]);
  });

  it('sets quantities and removes a line at zero', () => {
    const lines = addLine([], hit({ stockQty: 5 }));
    const id = lines[0]?.id ?? '';
    expect(setLineQty(lines, id, 9)[0]?.qty).toBe(5);
    expect(setLineQty(lines, id, 0)).toEqual([]);
  });

  it('keeps a printed line apart from the plain line of the same size (R2-3)', () => {
    const printable = hit({
      stockQty: 5,
      printing: { price: 30_000, nameMaxLength: 12, numberMax: 99 },
    });
    let lines = addLine([], printable);
    lines = setLinePrint(lines, lines[0]?.id ?? '', { printName: 'Kane', printNumber: '9' });
    lines = addLine(lines, printable);
    expect(lines).toHaveLength(2);
    expect(lines.map(manualItem)).toEqual([
      { variantId: printable.variantId, qty: 1, print: { name: 'Kane', number: 9 } },
      { variantId: printable.variantId, qty: 1 },
    ]);
    expect(
      buildManualOrderBody(
        form,
        setLinePrint(lines, lines[0]?.id ?? '', { printNumber: '123' }),
        1,
        'k',
      ),
    ).toHaveProperty('error');
  });
});

describe('buildManualOrderBody', () => {
  const lines = addLine([], hit());

  it('builds the request with the quoted total and leaves out blank optional fields', () => {
    expect(buildManualOrderBody(form, lines, 158_000, 'key-1')).toEqual({
      body: {
        idempotencyKey: 'key-1',
        channel: 'MANUAL_PHONE',
        name: 'Rahim Uddin',
        phone: '01712-345678',
        upazilaId: 10001,
        addressLine: 'House 12, Road 5',
        items: [{ variantId: hit().variantId, qty: 1 }],
        expectedTotal: 158_000,
      },
    });
  });

  it('explains what is missing', () => {
    expect(buildManualOrderBody(form, [], 1, 'k')).toEqual({ error: 'Add at least one item.' });
    expect(buildManualOrderBody({ ...form, phone: '12345' }, lines, 1, 'k')).toHaveProperty(
      'error',
    );
    expect(buildManualOrderBody({ ...form, email: 'not-an-email' }, lines, 1, 'k')).toHaveProperty(
      'error',
    );
    expect(buildManualOrderBody({ ...form, upazilaId: '' }, lines, 1, 'k')).toHaveProperty('error');
    expect(buildManualOrderBody(form, lines, null, 'k')).toHaveProperty('error');
  });
});

describe('buildRefundBody', () => {
  it('converts taka to paisa and stays within what is left', () => {
    expect(buildRefundBody('500', 'Late delivery', 'bkash', 158_000)).toEqual({
      body: { amount: 50_000, reason: 'Late delivery', method: 'bkash' },
    });
    expect(buildRefundBody('2000', 'Too much', 'cash', 158_000)).toHaveProperty('error');
    expect(buildRefundBody('100', 'x', 'cash', 158_000)).toHaveProperty('error');
    expect(buildRefundBody('', 'Reason', 'cash', 158_000)).toHaveProperty('error');
  });
});
