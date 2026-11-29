import { describe, expect, it } from 'vitest';

import { buildDeliveryBody } from '@/components/admin/delivery-settings-form';
import { jsonLd, summariseDelivery, whatsappHref } from '@/lib/catalog/delivery';

const rule = (
  districtId: number | null,
  districtName: string | null,
  fee: number,
  minOrderValue = 0,
) => ({
  id: crypto.randomUUID(),
  districtId,
  districtName,
  fee,
  minOrderValue,
});

describe('summariseDelivery', () => {
  it('lists district fees first and the default last, ignoring tiered rules', () => {
    expect(
      summariseDelivery({
        rules: [rule(null, null, 13_000), rule(47, 'Dhaka', 8_000), rule(47, 'Dhaka', 0, 300_000)],
        freeDeliveryThreshold: null,
        whatsappNumber: null,
      }),
    ).toEqual([
      { label: 'Dhaka', fee: 8_000 },
      { label: 'Rest of Bangladesh', fee: 13_000 },
    ]);
  });
});

describe('whatsappHref', () => {
  it('builds a wa.me link with digits only and an encoded message', () => {
    expect(whatsappHref('+880 1712-345678', 'Hi & hello')).toBe(
      'https://wa.me/8801712345678?text=Hi%20%26%20hello',
    );
  });

  it('returns null when no usable number is set', () => {
    expect(whatsappHref(null, 'x')).toBeNull();
    expect(whatsappHref('123', 'x')).toBeNull();
  });
});

describe('jsonLd', () => {
  it('escapes < so product text cannot close the script tag', () => {
    const out = jsonLd({ name: '</script><script>alert(1)</script>' });
    expect(out).not.toContain('<');
    expect(JSON.parse(out)).toEqual({ name: '</script><script>alert(1)</script>' });
  });
});

describe('buildDeliveryBody', () => {
  const def = { districtId: '', minOrder: '0', fee: '130' };

  it('converts taka to paisa', () => {
    expect(buildDeliveryBody([def, { districtId: '47', minOrder: '', fee: '80' }], '3000')).toEqual(
      {
        body: {
          rules: [
            { districtId: null, minOrderValue: 0, fee: 13_000 },
            { districtId: 47, minOrderValue: 0, fee: 8_000 },
          ],
          freeDeliveryThreshold: 300_000,
        },
      },
    );
  });

  it('requires a default rule', () => {
    expect(buildDeliveryBody([{ districtId: '47', minOrder: '0', fee: '80' }], '')).toHaveProperty(
      'error',
    );
  });

  it('rejects duplicates and non-whole amounts', () => {
    expect(buildDeliveryBody([def, def], '')).toHaveProperty('error');
    expect(buildDeliveryBody([{ ...def, fee: '80.5' }], '')).toHaveProperty('error');
    expect(buildDeliveryBody([def], '-1')).toHaveProperty('error');
  });

  it('treats an empty threshold as never free', () => {
    expect(buildDeliveryBody([def], ' ')).toMatchObject({ body: { freeDeliveryThreshold: null } });
  });
});
