'use client';

import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import {
  COUPON_STATE_TEXT,
  couponBody,
  couponSummary,
  couponToForm,
  emptyCouponForm,
  type AdminCoupon,
  type CouponForm,
  type CouponState,
  type CouponType,
} from '@/lib/admin/coupons';
import { apiMessage } from '@/lib/auth/messages';
import { formatTaka } from '@/lib/money';
import { cn } from '@/lib/utils';

import { NoPermission, useAdmin } from './admin-shell';
import { SelectField, TextField } from './field';

const dateTime = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Dhaka',
});

function CouponStateBadge({ state }: { state: CouponState }) {
  return (
    <span
      className={cn(
        'rounded px-2 py-0.5 text-xs font-medium',
        state === 'ACTIVE' && 'bg-emerald-600/10 text-emerald-800 dark:text-emerald-300',
        state === 'SCHEDULED' && 'bg-sky-500/15 text-sky-900 dark:text-sky-200',
        state !== 'ACTIVE' && state !== 'SCHEDULED' && 'bg-muted text-muted-foreground',
      )}
    >
      {COUPON_STATE_TEXT[state]}
    </span>
  );
}

type Editing = { mode: 'new' } | { mode: 'edit'; coupon: AdminCoupon } | null;

/** Admin coupons (A-102): the list, and a form to create or change one. */
export function CouponManager() {
  const { can } = useAdmin();
  const allowed = can('OFFERS_MANAGE');
  const [items, setItems] = useState<AdminCoupon[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    browserApi
      .GET('/admin/coupons')
      .then(({ data, error: apiError }) => {
        if (cancelled) return;
        if (data) {
          setItems(data.items);
          setError(null);
        } else setError(apiMessage(apiError));
      })
      .catch(() => {
        if (!cancelled) setError(apiMessage(null));
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, version]);

  if (!allowed) return <NoPermission what="manage coupons" />;

  const saved = (coupon: AdminCoupon, text: string) => {
    setEditing(null);
    setNotice(text.replace('{code}', coupon.code));
    setVersion((v) => v + 1);
  };

  return (
    <div className="flex flex-col gap-4">
      {editing ? (
        <CouponEditor
          key={editing.mode === 'edit' ? editing.coupon.id : 'new'}
          coupon={editing.mode === 'edit' ? editing.coupon : null}
          onCancel={() => {
            setEditing(null);
          }}
          onSaved={saved}
        />
      ) : (
        <div>
          <Button
            onClick={() => {
              setNotice(null);
              setEditing({ mode: 'new' });
            }}
          >
            New coupon
          </Button>
        </div>
      )}
      {notice ? <FormMessage tone="success">{notice}</FormMessage> : null}
      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      {!items && !error ? <p className="text-muted-foreground text-sm">Loading…</p> : null}
      {items?.length === 0 ? (
        <p className="text-muted-foreground text-sm">No coupons yet. Create the first one.</p>
      ) : null}
      {items && items.length > 0 ? (
        <ul className="bg-background divide-y rounded-lg border">
          {items.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block font-mono font-semibold tracking-wide">{c.code}</span>
                <span className="text-muted-foreground block text-xs">
                  {couponSummary(c)}
                  {c.description ? ` · ${c.description}` : ''}
                </span>
              </span>
              <span className="text-muted-foreground text-xs">
                Used {c.usedCount}
                {c.usageLimit === null ? '' : ` of ${String(c.usageLimit)}`}
                {c.discountGiven > 0 ? ` · ${formatTaka(c.discountGiven)} off` : ''}
                <br />
                {c.endsAt ? `Ends ${dateTime.format(new Date(c.endsAt))}` : 'No end date'}
              </span>
              <CouponStateBadge state={c.state} />
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setNotice(null);
                  setEditing({ mode: 'edit', coupon: c });
                }}
              >
                Edit
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function CouponEditor({
  coupon,
  onCancel,
  onSaved,
}: {
  coupon: AdminCoupon | null;
  onCancel: () => void;
  onSaved: (coupon: AdminCoupon, text: string) => void;
}) {
  const [form, setForm] = useState<CouponForm>(() =>
    coupon ? couponToForm(coupon) : emptyCouponForm(),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof CouponForm>(key: K, value: CouponForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const built = couponBody(form);
    if ('error' in built) {
      setError(built.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { data, error: apiError } = coupon
        ? await browserApi.PUT('/admin/coupons/{id}', {
            params: { path: { id: coupon.id } },
            body: built.body,
          })
        : await browserApi.POST('/admin/coupons', { body: built.body });
      if (data)
        onSaved(data, coupon ? 'Saved {code}.' : 'Created {code}. Shoppers can use it now.');
      else setError(apiMessage(apiError));
    } catch {
      setError(apiMessage(null));
    }
    setBusy(false);
  }

  async function toggle() {
    if (!coupon) return;
    setBusy(true);
    setError(null);
    const status = coupon.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    try {
      const { data, error: apiError } = await browserApi.POST('/admin/coupons/{id}/status', {
        params: { path: { id: coupon.id } },
        body: { status },
      });
      if (data) {
        onSaved(data, status === 'ACTIVE' ? '{code} is switched on.' : '{code} is switched off.');
      } else setError(apiMessage(apiError));
    } catch {
      setError(apiMessage(null));
    }
    setBusy(false);
  }

  return (
    <form
      onSubmit={(e) => void save(e)}
      className="bg-background flex flex-col gap-4 rounded-lg border p-4"
      aria-labelledby="coupon-form-title"
      noValidate
    >
      <h2 id="coupon-form-title" className="font-semibold">
        {coupon ? `Edit ${coupon.code}` : 'New coupon'}
      </h2>
      <fieldset disabled={busy} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id="coupon-code"
            label="Code"
            hint={
              coupon && coupon.usedCount > 0
                ? 'Already used on orders, so it cannot be renamed.'
                : 'What shoppers type, e.g. WINTER10. Letters, numbers and dashes.'
            }
            value={form.code}
            maxLength={30}
            required
            readOnly={coupon !== null && coupon.usedCount > 0}
            className="[&_input]:font-mono [&_input]:uppercase"
            onChange={(e) => {
              set('code', e.target.value);
            }}
          />
          <TextField
            id="coupon-note"
            label="Note for staff (optional)"
            hint="Never shown to shoppers."
            value={form.description}
            maxLength={200}
            onChange={(e) => {
              set('description', e.target.value);
            }}
          />
        </div>
        <SelectField
          id="coupon-type"
          label="Discount"
          value={form.type}
          options={[
            { value: 'PERCENT', label: 'Percentage off the order' },
            { value: 'FIXED', label: 'Fixed amount off the order' },
          ]}
          onChange={(e) => {
            set('type', e.target.value as CouponType);
          }}
        />
        {form.type === 'PERCENT' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="coupon-percent"
              label="Percentage off"
              hint="1 to 90"
              inputMode="numeric"
              value={form.percentOff}
              onChange={(e) => {
                set('percentOff', e.target.value);
              }}
            />
            <TextField
              id="coupon-max"
              label="Most it can take off, in taka (optional)"
              inputMode="decimal"
              value={form.maxDiscount}
              onChange={(e) => {
                set('maxDiscount', e.target.value);
              }}
            />
          </div>
        ) : (
          <TextField
            id="coupon-amount"
            label="Amount off, in taka"
            inputMode="decimal"
            value={form.amountOff}
            onChange={(e) => {
              set('amountOff', e.target.value);
            }}
          />
        )}
        <TextField
          id="coupon-min"
          label="Minimum order, in taka (optional)"
          hint="Counted after offers, before delivery."
          inputMode="decimal"
          value={form.minOrder}
          onChange={(e) => {
            set('minOrder', e.target.value);
          }}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id="coupon-starts"
            label="Starts (Bangladesh time)"
            type="datetime-local"
            value={form.startsAt}
            required
            onChange={(e) => {
              set('startsAt', e.target.value);
            }}
          />
          <TextField
            id="coupon-ends"
            label="Ends (Bangladesh time, optional)"
            type="datetime-local"
            value={form.endsAt}
            onChange={(e) => {
              set('endsAt', e.target.value);
            }}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id="coupon-limit"
            label="Uses in total (optional)"
            hint="Leave empty for no limit."
            inputMode="numeric"
            value={form.usageLimit}
            onChange={(e) => {
              set('usageLimit', e.target.value);
            }}
          />
          <TextField
            id="coupon-per-customer"
            label="Uses per customer"
            hint="Counted by phone number and account. Leave empty for no limit."
            inputMode="numeric"
            value={form.perCustomerLimit}
            onChange={(e) => {
              set('perCustomerLimit', e.target.value);
            }}
          />
        </div>
        <p className="text-muted-foreground text-xs">
          One code per order. It is taken off after offers and never off the delivery charge.
          Cancelled orders do not count toward the limits.
        </p>
      </fieldset>
      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>
          {busy ? 'Saving…' : coupon ? 'Save' : 'Create coupon'}
        </Button>
        {coupon ? (
          <Button type="button" variant="outline" disabled={busy} onClick={() => void toggle()}>
            {coupon.status === 'ACTIVE' ? 'Switch off' : 'Switch on'}
          </Button>
        ) : null}
        <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
