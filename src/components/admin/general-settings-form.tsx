'use client';

import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import type { CourierOption } from '@/lib/admin/orders';
import { buildSettingsBody, settingsToForm, type SettingsForm } from '@/lib/admin/staff';
import { browserApi } from '@/lib/api/browser';
import { apiMessage } from '@/lib/auth/messages';

import { NoPermission, useAdmin } from './admin-shell';
import { SelectField, TextAreaField, TextField } from './field';

type Message = { tone: 'error' | 'success'; text: string } | null;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const id = `settings-${title.toLowerCase().replace(/\W+/g, '-')}`;
  return (
    <section
      aria-labelledby={id}
      className="bg-background flex flex-col gap-3 rounded-lg border p-4"
    >
      <h2 id={id} className="font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input
        type="checkbox"
        className="mt-1"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        {label}
        <span className="text-muted-foreground block text-xs">{hint}</span>
      </span>
    </label>
  );
}

/** Shop profile, payments, notifications, order rules and the courier sandbox switch (FR-16). */
export function GeneralSettingsForm() {
  const { can } = useAdmin();
  const allowed = can('SETTINGS_MANAGE');
  const [form, setForm] = useState<SettingsForm | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    void browserApi
      .GET('/admin/settings/general')
      .then(({ data, error }) => {
        if (cancelled) return;
        if (data) setForm(settingsToForm(data));
        else setMessage({ tone: 'error', text: apiMessage(error) });
      })
      .catch(() => {
        if (!cancelled) setMessage({ tone: 'error', text: apiMessage(null) });
      });
    return () => {
      cancelled = true;
    };
  }, [allowed]);

  if (!allowed) return <NoPermission what="change settings" />;
  if (!form) {
    return message ? (
      <FormMessage tone={message.tone}>{message.text}</FormMessage>
    ) : (
      <p className="text-muted-foreground text-sm">Loading…</p>
    );
  }

  const set = (patch: Partial<SettingsForm>) => setForm({ ...form, ...patch });

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!form) return;
    const built = buildSettingsBody(form);
    if ('error' in built) {
      setMessage({ tone: 'error', text: built.error });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const { data, error } = await browserApi.PATCH('/admin/settings/general', {
        body: built.body,
      });
      if (data) {
        setForm(settingsToForm(data));
        setMessage({ tone: 'success', text: 'Settings saved.' });
      } else setMessage({ tone: 'error', text: apiMessage(error) });
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void save(e)} className="flex flex-col gap-6">
      <Section title="Shop">
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            id="shop-name"
            label="Shop name"
            value={form.shopName}
            onChange={(e) => set({ shopName: e.target.value })}
            maxLength={80}
            required
          />
          <TextField
            id="shop-phone"
            label="Contact phone"
            value={form.contactPhone}
            onChange={(e) => set({ contactPhone: e.target.value })}
            maxLength={30}
          />
          <TextField
            id="shop-email"
            label="Contact email"
            type="email"
            value={form.contactEmail}
            onChange={(e) => set({ contactEmail: e.target.value })}
          />
          <TextField
            id="shop-whatsapp"
            label="WhatsApp number"
            hint="Shown as the WhatsApp button on product pages. Blank hides it."
            value={form.whatsapp}
            onChange={(e) => set({ whatsapp: e.target.value })}
            placeholder="01712-345678"
            inputMode="tel"
          />
        </div>
        <TextAreaField
          id="shop-address"
          label="Shop address"
          value={form.address}
          onChange={(e) => set({ address: e.target.value })}
          maxLength={300}
          className="[&_textarea]:min-h-20"
        />
      </Section>

      <Section title="Payments">
        <Toggle
          label="Cash on Delivery"
          hint="The only payment method for now. Switching it off pauses checkout on the shop; staff can still take phone orders."
          checked={form.codEnabled}
          onChange={(on) => set({ codEnabled: on })}
        />
        {!form.codEnabled ? (
          <FormMessage tone="error">
            Checkout will be paused for shoppers after you save.
          </FormMessage>
        ) : null}
      </Section>

      <Section title="Notifications">
        <Toggle
          label="Email shoppers their order confirmation"
          hint="Only shoppers who gave an email address get one."
          checked={form.customerOrderEmail}
          onChange={(on) => set({ customerOrderEmail: on })}
        />
        <TextField
          id="new-order-email"
          label="Email new orders to"
          hint="The order number, total and a link; no customer details. Blank sends nothing."
          type="email"
          value={form.newOrderEmail}
          onChange={(e) => set({ newOrderEmail: e.target.value })}
        />
      </Section>

      <Section title="Orders">
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            id="max-qty"
            label="Most of one size per order"
            inputMode="numeric"
            value={form.maxQtyPerVariant}
            onChange={(e) => set({ maxQtyPerVariant: e.target.value })}
          />
          <TextField
            id="max-items"
            label="Most items per order"
            inputMode="numeric"
            value={form.maxItemsPerOrder}
            onChange={(e) => set({ maxItemsPerOrder: e.target.value })}
          />
          <TextField
            id="auto-cancel"
            label="Cancel unconfirmed orders after (hours)"
            inputMode="numeric"
            value={form.autoCancelHours}
            onChange={(e) => set({ autoCancelHours: e.target.value })}
          />
          <TextField
            id="return-days"
            label="Returns accepted for (days after delivery)"
            inputMode="numeric"
            value={form.returnWindowDays}
            onChange={(e) => set({ returnWindowDays: e.target.value })}
          />
          <TextField
            id="high-value"
            label="Call before confirming orders over (taka)"
            hint="Large orders go to the phone-check queue. Blank switches this check off."
            inputMode="decimal"
            value={form.highValueThreshold}
            onChange={(e) => set({ highValueThreshold: e.target.value })}
          />
          <TextField
            id="max-photo"
            label="Largest product photo (MB)"
            inputMode="decimal"
            value={form.maxImageMb}
            onChange={(e) => set({ maxImageMb: e.target.value })}
          />
        </div>
      </Section>

      <Section title="Courier">
        <SelectField
          id="courier-mode"
          label="Courier connection"
          value={form.courierMode}
          onChange={(e) => set({ courierMode: e.target.value === 'live' ? 'live' : 'sandbox' })}
          options={[
            { value: 'sandbox', label: 'Sandbox (test bookings)' },
            { value: 'live', label: 'Live' },
          ]}
        />
        <p className="text-muted-foreground text-xs">
          This decides whether bookings with a connected courier go to its sandbox or its live
          service. The built-in test courier is used until one is connected.
        </p>
        <CourierStatus />
      </Section>

      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
      <div>
        <Button type="submit" disabled={busy}>
          Save settings
        </Button>
      </div>
    </form>
  );
}

/**
 * Pathao, Steadfast and RedX with their connection state (A-109). A courier is connected on the
 * server with its API keys; there is nothing to fill in here.
 */
function CourierStatus() {
  const [items, setItems] = useState<CourierOption[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void browserApi
      .GET('/admin/couriers')
      .then(({ data }) => {
        if (!cancelled && data) setItems(data.items.filter((c) => c.provider !== 'MOCK'));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!items) return null;
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">Couriers</h3>
      <ul className="divide-y rounded-md border text-sm">
        {items.map((c) => (
          <li key={c.provider} className="flex items-center justify-between gap-3 px-3 py-2">
            <span>{c.label}</span>
            <span
              className={
                c.connected
                  ? 'rounded bg-emerald-50 px-2 py-0.5 text-xs text-emerald-800'
                  : 'bg-muted text-muted-foreground rounded px-2 py-0.5 text-xs'
              }
            >
              {c.connected ? 'Connected' : 'Not connected yet'}
            </span>
          </li>
        ))}
      </ul>
      {items.some((c) => !c.connected) ? (
        <p className="text-muted-foreground text-xs">
          Couriers that are not connected cannot be booked yet. Their API keys are added on the
          server when the shop goes live.
        </p>
      ) : null}
    </div>
  );
}
