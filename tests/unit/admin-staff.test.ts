import { describe, expect, it } from 'vitest';

import {
  actionText,
  buildNewStaffBody,
  buildSettingsBody,
  checkRange,
  dhakaDay,
  presetRange,
  settingsToForm,
  togglePermission,
  type GeneralSettings,
} from '@/lib/admin/staff';

const settings: GeneralSettings = {
  'shop.name': 'ZyroCommerce',
  'shop.contactPhone': null,
  'shop.contactEmail': null,
  'shop.address': null,
  'shop.whatsappNumber': '8801712345678',
  'payments.codEnabled': true,
  'notifications.customerOrderEmail': true,
  'notifications.newOrderEmail': null,
  'order.maxQtyPerVariant': 5,
  'order.maxItemsPerOrder': 20,
  'orders.autoCancelHours': 48,
  'orders.returnWindowDays': 7,
  'risk.highValueThreshold': 1_000_000,
  'uploads.maxImageBytes': 5_000_000,
  'courier.mode': 'sandbox',
};

describe('staff helpers', () => {
  it('toggles permissions in a stable order', () => {
    expect(togglePermission(['REPORTS_FULL'], 'ORDERS_VIEW', true)).toEqual([
      'ORDERS_VIEW',
      'REPORTS_FULL',
    ]);
    expect(togglePermission(['ORDERS_VIEW', 'REPORTS_FULL'], 'ORDERS_VIEW', false)).toEqual([
      'REPORTS_FULL',
    ]);
  });

  it('checks a new staff member', () => {
    expect(
      buildNewStaffBody({ name: ' Nadia ', email: 'Nadia@Shop.com ', preset: 'ORDER_STAFF' }),
    ).toEqual({
      body: { name: 'Nadia', email: 'nadia@shop.com', preset: 'ORDER_STAFF' },
    });
    expect(buildNewStaffBody({ name: '', email: 'a@b.co', preset: 'ORDER_STAFF' })).toHaveProperty(
      'error',
    );
    expect(buildNewStaffBody({ name: 'A', email: 'nope', preset: 'ORDER_STAFF' })).toHaveProperty(
      'error',
    );
    expect(buildNewStaffBody({ name: 'A', email: 'a@b.co', preset: 'ADMIN' })).toHaveProperty(
      'error',
    );
  });

  it('names known audit actions and leaves others as they are', () => {
    expect(actionText('staff.session.login')).toBe('Signed in');
    expect(actionText('something.new')).toBe('something.new');
  });
});

describe('settings form', () => {
  it('round-trips the saved settings', () => {
    const form = settingsToForm(settings);
    expect(form.whatsapp).toBe('01712345678');
    expect(form.highValueThreshold).toBe('10000');
    expect(form.maxImageMb).toBe('5');
    expect(buildSettingsBody(form)).toEqual({ body: settings });
  });

  it('turns blanks into null and checks numbers, emails and the WhatsApp number', () => {
    const form = settingsToForm(settings);
    const blank = buildSettingsBody({
      ...form,
      whatsapp: '',
      highValueThreshold: '',
      contactEmail: '',
    });
    expect(blank).toMatchObject({
      body: {
        'shop.whatsappNumber': null,
        'risk.highValueThreshold': null,
        'shop.contactEmail': null,
      },
    });
    expect(buildSettingsBody({ ...form, whatsapp: '01812-000111' })).toMatchObject({
      body: { 'shop.whatsappNumber': '8801812000111' },
    });
    expect(buildSettingsBody({ ...form, whatsapp: '12345' })).toHaveProperty('error');
    expect(buildSettingsBody({ ...form, returnWindowDays: '-1' })).toHaveProperty('error');
    expect(buildSettingsBody({ ...form, autoCancelHours: '0' })).toHaveProperty('error');
    expect(buildSettingsBody({ ...form, newOrderEmail: 'not an email' })).toHaveProperty('error');
    expect(buildSettingsBody({ ...form, maxImageMb: '11' })).toHaveProperty('error');
    expect(buildSettingsBody({ ...form, shopName: ' ' })).toHaveProperty('error');
  });
});

describe('report dates', () => {
  it('uses Bangladesh days', () => {
    const lateEvening = new Date('2026-11-29T19:30:00Z'); // 01:30 on the 30th in Dhaka
    expect(dhakaDay(lateEvening)).toBe('2026-11-30');
    expect(presetRange(7, lateEvening)).toEqual({ from: '2026-11-24', to: '2026-11-30' });
    expect(presetRange(1, lateEvening)).toEqual({ from: '2026-11-30', to: '2026-11-30' });
  });

  it('checks a typed range like the API does', () => {
    expect(checkRange('2026-11-01', '2026-11-30')).toBeNull();
    expect(checkRange('2026-11-30', '2026-11-01')).toMatch(/before/);
    expect(checkRange('2025-01-01', '2026-11-30')).toMatch(/366/);
    expect(checkRange('', '2026-11-30')).toMatch(/Pick/);
  });
});
