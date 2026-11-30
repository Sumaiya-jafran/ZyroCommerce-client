'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { browserApi } from '@/lib/api/browser';
import { apiMessage, codeOf, GENERIC_ERROR } from '@/lib/auth/messages';
import { useCustomerSession } from '@/lib/auth/use-customer-session';
import type { Cart, Locations, SavedAddress } from '@/lib/cart/types';
import { useCart } from '@/lib/cart/use-cart';
import { formatTaka } from '@/lib/money';

import { LocationFields, type LocationChoice } from './address-fields';
import { CouponBox } from './coupon-box';

interface Fields {
  name: string;
  phone: string;
  email: string;
  addressLine: string;
  deliveryInstructions: string;
  saveAddress: boolean;
}

const EMPTY_LOCATION: LocationChoice = { divisionId: '', districtId: '', upazilaId: '' };

/** Quick client-side check so shoppers see mistakes early. The server checks everything again. */
export function phoneLooksValid(phone: string): boolean {
  return /^(?:\+?880|0)?1[3-9]\d{8}$/.test(phone.replace(/[\s\-().]/g, ''));
}

export function CheckoutForm() {
  const router = useRouter();
  const session = useCustomerSession();
  const { cart, status: cartStatus, reload: reloadCart } = useCart();
  const [locations, setLocations] = useState<Locations | null>(null);
  const [saved, setSaved] = useState<SavedAddress[]>([]);
  const [fields, setFields] = useState<Fields>({
    name: '',
    phone: '',
    email: '',
    addressLine: '',
    deliveryInstructions: '',
    saveAddress: true,
  });
  const [location, setLocation] = useState<LocationChoice>(EMPTY_LOCATION);
  const [quote, setQuote] = useState<Cart | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // One key per checkout attempt; kept across retries of the same submit (network errors) so the
  // API returns the first order instead of creating a second one.
  const keyRef = useRef<string | null>(null);
  const prefilled = useRef(false);

  useEffect(() => {
    let cancelled = false;
    void browserApi.GET('/locations').then(({ data }) => {
      if (cancelled) return;
      if (data) setLocations(data);
      else setError(GENERIC_ERROR);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (session.status !== 'signedIn' || prefilled.current) return;
    prefilled.current = true;
    const user = session.user;
    void browserApi.GET('/account/addresses').then(({ data }) => {
      const first = data?.addresses[0];
      setSaved(data?.addresses ?? []);
      setFields((f) => ({
        ...f,
        name: f.name || (first?.recipientName ?? user.name),
        email: f.email || (user.email ?? ''),
        ...(first && !f.addressLine
          ? {
              phone: first.phone,
              addressLine: first.line,
              deliveryInstructions: first.deliveryInstructions ?? '',
            }
          : {}),
      }));
      if (first) {
        setLocation({
          divisionId: String(first.divisionId),
          districtId: String(first.districtId),
          upazilaId: String(first.upazilaId),
        });
      }
    });
  }, [session]);

  // Ask the API for the delivery fee and total whenever the district or cart changes.
  const cartKey = cart
    ? `${cart.lines.map((l) => `${l.variantId}:${String(l.qty)}`).join(',')}|${cart.coupon?.code ?? ''}`
    : '';
  useEffect(() => {
    if (location.districtId === '' || cartKey === '') return;
    let cancelled = false;
    void browserApi
      .GET('/cart', { params: { query: { districtId: Number(location.districtId) } } })
      .then(({ data }) => {
        if (!cancelled && data) setQuote(data);
      });
    return () => {
      cancelled = true;
    };
  }, [location.districtId, cartKey]);

  const update = (change: Partial<Fields>) => {
    keyRef.current = null;
    setFields((f) => ({ ...f, ...change }));
  };

  if (cartStatus === 'error') return <FormMessage tone="error">{GENERIC_ERROR}</FormMessage>;
  if (!cart || !locations)
    return <p className="text-muted-foreground text-sm">Loading checkout…</p>;
  if (cart.lines.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-muted-foreground">Your cart is empty.</p>
        <Button asChild>
          <Link href="/shop">Shop jerseys</Link>
        </Button>
      </div>
    );
  }
  if (!cart.canCheckout && cart.coupon?.problem) {
    // Only the code is in the way: let the shopper fix or remove it here.
    return (
      <div className="flex max-w-md flex-col gap-4">
        <FormMessage tone="error">Your discount code cannot be used on this order.</FormMessage>
        <CouponBox />
      </div>
    );
  }
  if (!cart.canCheckout) {
    return (
      <FormMessage tone="error">
        Some items in your cart need attention.{' '}
        <Link href="/cart" className="underline">
          Review your cart
        </Link>
        .
      </FormMessage>
    );
  }

  const current = quote && location.districtId !== '' ? quote : null;
  const deliveryFee = current?.deliveryFee ?? null;
  const total = current?.total ?? null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!phoneLooksValid(fields.phone)) {
      setError('Enter a Bangladeshi mobile number, for example 01712-345678.');
      return;
    }
    if (location.upazilaId === '' || total === null) {
      setError('Choose your division, district and upazila or thana.');
      return;
    }
    keyRef.current ??= crypto.randomUUID();
    setSubmitting(true);
    try {
      const { data, error: apiError } = await browserApi.POST('/checkout', {
        body: {
          idempotencyKey: keyRef.current,
          name: fields.name,
          phone: fields.phone,
          email: fields.email,
          upazilaId: Number(location.upazilaId),
          addressLine: fields.addressLine,
          deliveryInstructions: fields.deliveryInstructions,
          expectedTotal: total,
          ...(session.status === 'signedIn' ? { saveAddress: fields.saveAddress } : {}),
        },
      });
      if (data) {
        reloadCart();
        router.push(`/orders/track?placed=1#t=${encodeURIComponent(data.lookupToken)}`);
        return;
      }
      keyRef.current = null;
      const code = codeOf(apiError);
      if (
        code === 'PRICE_CHANGED' ||
        code === 'OUT_OF_STOCK' ||
        code === 'ITEM_UNAVAILABLE' ||
        code?.startsWith('COUPON_')
      ) {
        reloadCart();
        setQuote(null);
      }
      setError(apiMessage(apiError));
      setSubmitting(false);
    } catch {
      // Network failure: keep the key, so pressing the button again cannot order twice.
      setError('We could not reach the shop. Check your connection and press Place order again.');
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void submit(e)}
      className="grid gap-8 md:grid-cols-[1fr_20rem]"
      noValidate
    >
      <div className="flex flex-col gap-6">
        {saved.length > 1 ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="saved-address">Saved addresses</Label>
            <select
              id="saved-address"
              className="border-input h-11 rounded-md border bg-transparent px-2 text-base sm:text-sm"
              defaultValue=""
              onChange={(e) => {
                const a = saved.find((s) => s.id === e.target.value);
                if (!a) return;
                update({
                  name: a.recipientName,
                  phone: a.phone,
                  addressLine: a.line,
                  deliveryInstructions: a.deliveryInstructions ?? '',
                });
                setLocation({
                  divisionId: String(a.divisionId),
                  districtId: String(a.districtId),
                  upazilaId: String(a.upazilaId),
                });
              }}
            >
              <option value="">Choose a saved address…</option>
              {saved.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label ?? a.recipientName}: {a.line}, {a.upazila}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <fieldset className="flex flex-col gap-4">
          <legend className="mb-2 font-medium">Your details</legend>
          <Field id="name" label="Full name">
            <Input
              id="name"
              autoComplete="name"
              required
              minLength={2}
              maxLength={100}
              value={fields.name}
              onChange={(e) => {
                update({ name: e.target.value });
              }}
            />
          </Field>
          <Field
            id="phone"
            label="Mobile number"
            hint="The courier calls this number. Example: 01712-345678"
          >
            <Input
              id="phone"
              aria-describedby="phone-hint"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              maxLength={20}
              value={fields.phone}
              onChange={(e) => {
                update({ phone: e.target.value });
              }}
            />
          </Field>
          <Field
            id="email"
            label="Email (optional)"
            hint="For your order confirmation and tracking link."
          >
            <Input
              id="email"
              aria-describedby="email-hint"
              type="email"
              autoComplete="email"
              maxLength={254}
              value={fields.email}
              onChange={(e) => {
                update({ email: e.target.value });
              }}
            />
          </Field>
        </fieldset>

        <fieldset className="flex flex-col gap-4">
          <legend className="mb-2 font-medium">Delivery address</legend>
          <LocationFields
            locations={locations}
            value={location}
            onChange={(value) => {
              keyRef.current = null;
              setLocation(value);
            }}
          />
          <Field id="address-line" label="House, road and area">
            <textarea
              id="address-line"
              required
              minLength={5}
              maxLength={300}
              rows={3}
              autoComplete="street-address"
              className="border-input rounded-md border bg-transparent px-3 py-2 text-base sm:text-sm"
              value={fields.addressLine}
              onChange={(e) => {
                update({ addressLine: e.target.value });
              }}
            />
          </Field>
          <Field id="instructions" label="Delivery instructions (optional)">
            <Input
              id="instructions"
              maxLength={300}
              value={fields.deliveryInstructions}
              onChange={(e) => {
                update({ deliveryInstructions: e.target.value });
              }}
            />
          </Field>
          {session.status === 'signedIn' ? (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4"
                checked={fields.saveAddress}
                onChange={(e) => {
                  update({ saveAddress: e.target.checked });
                }}
              />
              Save this address to my account
            </label>
          ) : null}
        </fieldset>
      </div>

      <aside aria-label="Order summary" className="flex h-fit flex-col gap-3 rounded-lg border p-4">
        <h2 className="font-medium">Order summary</h2>
        <ul className="flex flex-col gap-2 text-sm">
          {cart.lines.map((line) => (
            <li key={line.variantId} className="flex justify-between gap-2">
              <span>
                {line.qty} × {line.productName} ({line.size})
              </span>
              <span>{formatTaka(line.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="flex flex-col gap-1 border-t pt-3 text-sm">
          <div className="flex justify-between">
            <dt>Items</dt>
            <dd>{formatTaka(cart.subtotal)}</dd>
          </div>
          {cart.offers.map((offer) => (
            <div key={offer.offerId} className="flex justify-between gap-3">
              <dt>{offer.title}</dt>
              <dd className="text-emerald-800 dark:text-emerald-300">
                −{formatTaka(offer.discount)}
              </dd>
            </div>
          ))}
          {cart.coupon && cart.coupon.discount > 0 ? (
            <div className="flex justify-between gap-3">
              <dt>Code {cart.coupon.code}</dt>
              <dd className="text-emerald-800 dark:text-emerald-300">
                −{formatTaka(cart.coupon.discount)}
              </dd>
            </div>
          ) : null}
          <div className="flex justify-between">
            <dt>Delivery</dt>
            <dd>{deliveryFee === null ? 'Choose your district' : formatTaka(deliveryFee)}</dd>
          </div>
          <div className="flex justify-between text-base font-semibold">
            <dt>Total to pay on delivery</dt>
            <dd aria-live="polite">{total === null ? '–' : formatTaka(total)}</dd>
          </div>
        </dl>
        <CouponBox className="border-t pt-3" />
        {error ? <FormMessage tone="error">{error}</FormMessage> : null}
        <Button type="submit" className="h-11" disabled={submitting || total === null}>
          {submitting ? 'Placing order…' : 'Place order'}
        </Button>
        <p className="text-muted-foreground text-xs">
          We may call to confirm your order before it ships.
        </p>
      </aside>
    </form>
  );
}

function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-muted-foreground text-xs">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
