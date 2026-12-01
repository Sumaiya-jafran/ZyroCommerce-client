'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { FreeDeliveryBar } from '@/components/catalog/product-buy';
import { skipOptimiser } from '@/components/catalog/product-image';
import { browserApi } from '@/lib/api/browser';
import { apiMessage, codeOf, GENERIC_ERROR } from '@/lib/auth/messages';
import { useCustomerSession } from '@/lib/auth/use-customer-session';
import { fallbackImage } from '@/lib/catalog/home';
import { printText, type Cart, type Locations, type SavedAddress } from '@/lib/cart/types';
import { useCart } from '@/lib/cart/use-cart';
import { formatTaka } from '@/lib/money';

import { LocationFields, type LocationChoice } from './address-fields';
import { CouponBox } from './coupon-box';
import { rememberOrderLink } from './order-link';

interface Fields {
  name: string;
  phone: string;
  email: string;
  addressLine: string;
  deliveryInstructions: string;
  saveAddress: boolean;
}

type FieldErrors = Partial<Record<'name' | 'phone' | 'email' | 'area' | 'addressLine', true>>;

const EMPTY_LOCATION: LocationChoice = { divisionId: '', districtId: '', upazilaId: '' };

/** Quick client-side check so shoppers see mistakes early. The server checks everything again. */
export function phoneLooksValid(phone: string): boolean {
  return /^(?:\+?880|0)?1[3-9]\d{8}$/.test(phone.replace(/[\s\-().]/g, ''));
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Which fields need fixing before the order can be sent. */
export function checkoutErrors(fields: Fields, location: LocationChoice): FieldErrors {
  const errors: FieldErrors = {};
  if (fields.name.trim().length < 2) errors.name = true;
  if (!phoneLooksValid(fields.phone)) errors.phone = true;
  if (fields.email.trim() !== '' && !EMAIL.test(fields.email.trim())) errors.email = true;
  if (location.upazilaId === '') errors.area = true;
  if (fields.addressLine.trim().length < 5) errors.addressLine = true;
  return errors;
}

/**
 * Guest Cash on Delivery checkout (design J-Checkout): contact, delivery address (division,
 * district, upazila or thana) and payment. The total comes from the API for the chosen district,
 * and the API checks prices, stock and the delivery fee again when the order is placed.
 */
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
  const [shown, setShown] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  // One key per checkout attempt; kept across retries of the same submit (network errors) so the
  // API returns the first order instead of creating a second one.
  const keyRef = useRef<string | null>(null);
  const prefilled = useRef(false);
  const errorRef = useRef<HTMLDivElement>(null);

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

  const heading = (
    <div className="pg-h" style={{ padding: 0 }}>
      <div>
        <h1 className="disp" id="co-h">
          Checkout
        </h1>
        <p>
          {session.status === 'signedIn' ? (
            'Cash on Delivery: you pay when the parcel arrives.'
          ) : (
            <>
              No account needed.{' '}
              <Link href="/login?returnTo=%2Fcheckout" style={{ fontWeight: 800 }}>
                Log in
              </Link>{' '}
              to use saved addresses.
            </>
          )}
        </p>
      </div>
    </div>
  );

  if (cartStatus === 'error') return <Blocked heading={heading}>{GENERIC_ERROR}</Blocked>;
  if (!cart || !locations) {
    return (
      <Blocked heading={heading} tone="info">
        Loading checkout…
      </Blocked>
    );
  }
  if (cart.lines.length === 0) {
    return (
      <div className="co-form">
        {heading}
        <div className="empty">
          <span className="big" aria-hidden="true">
            0
          </span>
          <h2 className="disp" style={{ margin: 0, fontSize: 40 }}>
            Your cart is empty.
          </h2>
          <Link href="/shop" className="btn">
            Shop jerseys
          </Link>
        </div>
      </div>
    );
  }
  if (!cart.canCheckout && cart.coupon?.problem) {
    // Only the code is in the way: let the shopper fix or remove it here.
    return (
      <div className="co-form" style={{ maxWidth: 560 }}>
        {heading}
        <div className="notice warn" role="alert">
          <div>Your discount code cannot be used on this order.</div>
        </div>
        <div className="card co-sec">
          <CouponBox />
        </div>
      </div>
    );
  }
  if (!cart.canCheckout) {
    return (
      <Blocked heading={heading}>
        Some items in your cart need attention.{' '}
        <Link href="/cart" style={{ fontWeight: 800 }}>
          Review your cart
        </Link>
        .
      </Blocked>
    );
  }

  const current = quote && location.districtId !== '' ? quote : null;
  const deliveryFee = current?.deliveryFee ?? null;
  const total = current?.total ?? null;
  const afterDiscounts = cart.subtotal - cart.discountTotal;
  const districtName =
    locations.districts.find((d) => String(d.id) === location.districtId)?.name ?? null;
  const errorCount = Object.keys(shown).length;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const found = checkoutErrors(fields, location);
    setShown(found);
    if (Object.keys(found).length > 0) {
      requestAnimationFrame(() => errorRef.current?.focus());
      return;
    }
    if (total === null) {
      setError('Getting the delivery fee for your district. Please try again in a moment.');
      return;
    }
    keyRef.current ??= crypto.randomUUID();
    setSubmitting(true);
    try {
      const { data, error: apiError } = await browserApi.POST('/checkout', {
        body: {
          idempotencyKey: keyRef.current,
          name: fields.name.trim(),
          phone: fields.phone,
          email: fields.email.trim(),
          upazilaId: Number(location.upazilaId),
          addressLine: fields.addressLine.trim(),
          deliveryInstructions: fields.deliveryInstructions.trim(),
          expectedTotal: total,
          ...(session.status === 'signedIn' ? { saveAddress: fields.saveAddress } : {}),
        },
      });
      if (data) {
        rememberOrderLink(data.lookupToken);
        reloadCart();
        router.push(`/orders/confirmed#t=${encodeURIComponent(data.lookupToken)}`);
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

  const invalid = (key: keyof FieldErrors) => (shown[key] ? true : undefined);

  return (
    <div className="cog">
      <form className="co-form" onSubmit={(e) => void submit(e)} noValidate aria-labelledby="co-h">
        {heading}
        {errorCount > 0 ? (
          <div className="notice warn" role="alert" tabIndex={-1} ref={errorRef}>
            <div>
              <strong>
                Please fix {errorCount} field{errorCount === 1 ? '' : 's'}
              </strong>{' '}
              highlighted below.
            </div>
          </div>
        ) : null}

        <section className="card co-sec" aria-labelledby="c1">
          <h2 className="disp" id="c1">
            <b>1</b>Contact
          </h2>
          {saved.length > 1 ? (
            <label className="fld2">
              Saved addresses
              <select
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
            </label>
          ) : null}
          <div className="grid2">
            <label className="fld2">
              Full name
              <input
                type="text"
                autoComplete="name"
                maxLength={100}
                value={fields.name}
                aria-invalid={invalid('name')}
                onChange={(e) => {
                  update({ name: e.target.value });
                }}
              />
              {shown.name ? <span className="em">Enter your name.</span> : null}
            </label>
            <label className="fld2">
              Mobile number
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="01XXXXXXXXX"
                maxLength={20}
                value={fields.phone}
                aria-invalid={invalid('phone')}
                onChange={(e) => {
                  update({ phone: e.target.value });
                }}
              />
              {shown.phone ? (
                <span className="em">Enter an 11-digit mobile number starting 01.</span>
              ) : null}
              <span className="hint">We call this number to confirm your order.</span>
            </label>
          </div>
          <label className="fld2">
            <span>
              Email <span className="opt">(optional, for your confirmation and tracking link)</span>
            </span>
            <input
              type="email"
              autoComplete="email"
              maxLength={254}
              value={fields.email}
              aria-invalid={invalid('email')}
              onChange={(e) => {
                update({ email: e.target.value });
              }}
            />
            {shown.email ? <span className="em">That email doesn’t look right.</span> : null}
          </label>
        </section>

        <section className="card co-sec" aria-labelledby="c2">
          <h2 className="disp" id="c2">
            <b>2</b>Delivery address
          </h2>
          <LocationFields
            locations={locations}
            value={location}
            look="store"
            invalid={Boolean(shown.area)}
            onChange={(value) => {
              keyRef.current = null;
              setLocation(value);
            }}
          />
          {shown.area ? (
            <span className="em" style={{ color: '#B3261E', fontWeight: 700, fontSize: 13 }}>
              Choose your division, district and upazila or thana.
            </span>
          ) : null}
          <label className="fld2">
            House, road and area
            <input
              type="text"
              autoComplete="street-address"
              placeholder="House, road, area"
              maxLength={300}
              value={fields.addressLine}
              aria-invalid={invalid('addressLine')}
              onChange={(e) => {
                update({ addressLine: e.target.value });
              }}
            />
            {shown.addressLine ? (
              <span className="em">Enter a full address so the courier can find you.</span>
            ) : null}
          </label>
          <label className="fld2">
            <span>
              Delivery instructions <span className="opt">(optional)</span>
            </span>
            <textarea
              placeholder="e.g. Call before arriving, gate on the left"
              maxLength={300}
              value={fields.deliveryInstructions}
              onChange={(e) => {
                update({ deliveryInstructions: e.target.value });
              }}
            />
          </label>
          {session.status === 'signedIn' ? (
            <label className="chk2">
              <input
                type="checkbox"
                checked={fields.saveAddress}
                onChange={(e) => {
                  update({ saveAddress: e.target.checked });
                }}
              />
              <span>Save this address to my account</span>
            </label>
          ) : null}
        </section>

        <section className="card co-sec" aria-labelledby="c3">
          <h2 className="disp" id="c3">
            <b>3</b>Payment
          </h2>
          <div className="pay" role="radiogroup" aria-label="Payment method">
            <div className="payo is-on" role="radio" aria-checked="true" tabIndex={0}>
              <span className="rd" aria-hidden="true" />
              <div>
                <strong>Cash on Delivery</strong>
                <small>
                  Pay {total === null ? 'the total' : formatTaka(total)} to the courier when your
                  parcel arrives.
                </small>
              </div>
            </div>
            <div className="payo off" role="radio" aria-checked="false" aria-disabled="true">
              <span className="rd" aria-hidden="true" />
              <div>
                <strong>Card &amp; mobile wallet</strong>
                <small>Coming in a later release.</small>
              </div>
            </div>
          </div>
        </section>

        {error ? (
          <div className="notice warn" role="alert">
            <div>{error}</div>
          </div>
        ) : null}
        <button
          type="submit"
          className="btn"
          style={{ justifyContent: 'center', height: 60, fontSize: 17 }}
          disabled={submitting}
        >
          {submitting ? <span className="spin" aria-hidden="true" /> : null}
          {submitting
            ? 'Placing order…'
            : `Place order${total === null ? '' : ` · ${formatTaka(total)}`}`}
        </button>
        <p className="small" style={{ margin: 0 }}>
          By placing your order you agree to our <Link href="/policies/terms">terms</Link> and{' '}
          <Link href="/policies/privacy">privacy policy</Link>. Prices and stock are checked again
          on our server before the order is created.
        </p>
      </form>

      <aside className="card sum" aria-label="Order summary">
        <h2 className="disp">Your order</h2>
        {cart.lines.map((line) => {
          const image = line.image?.url ?? fallbackImage(line.productSlug);
          return (
            <div key={line.lineId} className="oi">
              <Image
                src={image}
                alt=""
                width={1000}
                height={1120}
                sizes="64px"
                unoptimized={skipOptimiser(image)}
              />
              <span>
                <strong>{line.productName}</strong>
                <small>
                  Size {line.size} · Qty {line.qty}
                  {line.print ? ` · Printed ${printText(line.print)}` : ''}
                </small>
              </span>
              <strong>{formatTaka(line.lineTotal)}</strong>
            </div>
          );
        })}
        <div className="srow" style={{ borderTop: '1px solid rgba(16,17,20,.12)', paddingTop: 14 }}>
          <span>Subtotal</span>
          <strong>{formatTaka(cart.subtotal)}</strong>
        </div>
        {cart.offers.map((offer) => (
          <div key={offer.offerId} className="srow">
            <span>{offer.title}</span>
            <strong className="save">−{formatTaka(offer.discount)}</strong>
          </div>
        ))}
        {cart.coupon && cart.coupon.discount > 0 ? (
          <div className="srow">
            <span>Code {cart.coupon.code}</span>
            <strong className="save">−{formatTaka(cart.coupon.discount)}</strong>
          </div>
        ) : null}
        <div className="srow">
          <span>Delivery{districtName ? ` to ${districtName}` : ''}</span>
          <strong>
            {deliveryFee === null
              ? 'Choose your district'
              : deliveryFee === 0
                ? 'Free'
                : formatTaka(deliveryFee)}
          </strong>
        </div>
        <FreeDeliveryBar subtotal={afterDiscounts} threshold={cart.freeDeliveryThreshold} />
        <div className="srow tot">
          <span>Total to pay on delivery</span>
          <strong aria-live="polite">{total === null ? '–' : formatTaka(total)}</strong>
        </div>
        <CouponBox />
        <div className="cod">
          <span aria-hidden="true">✓</span>Delivery fee is calculated on the server from your
          district and order value.
        </div>
      </aside>
    </div>
  );
}

function Blocked({
  heading,
  tone = 'warn',
  children,
}: {
  heading: React.ReactNode;
  tone?: 'warn' | 'info';
  children: React.ReactNode;
}) {
  return (
    <div className="co-form" style={{ maxWidth: 720 }}>
      {heading}
      <div className={`notice ${tone}`} role={tone === 'warn' ? 'alert' : 'status'}>
        <div>{children}</div>
      </div>
    </div>
  );
}
