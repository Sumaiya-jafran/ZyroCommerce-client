'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { browserApi } from '@/lib/api/browser';
import { takeFragmentParams, TOKEN_PATTERN } from '@/lib/auth/fragment';
import { apiMessage, GENERIC_ERROR } from '@/lib/auth/messages';
import { whatsappHref } from '@/lib/catalog/delivery';
import type { OrderView } from '@/lib/cart/types';
import { formatTaka } from '@/lib/money';

import { OrderDetails } from './order-details';

/** Kept for this browser tab only, so reloading the confirmation page still shows the order. */
const TAB_KEY = 'zc_order_link';

function readTabToken(): string | null {
  try {
    const value = window.sessionStorage.getItem(TAB_KEY);
    return value && TOKEN_PATTERN.test(value) ? value : null;
  } catch {
    return null;
  }
}

function keepTabToken(token: string): void {
  try {
    window.sessionStorage.setItem(TAB_KEY, token);
  } catch {
    // Private mode or storage blocked: the order still shows now, just not after a reload.
  }
}

type State =
  | { status: 'checking' }
  | { status: 'form' }
  | { status: 'loading' }
  | { status: 'found'; order: OrderView };

/**
 * Order tracking for guests (PRD guest checkout): opened from the confirmation email's link (the
 * secret is in the URL fragment, which is never sent to a server), or by order number and phone.
 */
export function TrackOrder() {
  const placed = useSearchParams().get('placed') === '1';
  const [state, setState] = useState<State>({ status: 'checking' });
  const [error, setError] = useState<string | null>(null);
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState<string | null>(null);

  async function lookup(body: { token: string } | { orderNumber: string; phone: string }) {
    try {
      const { data, error: apiError } = await browserApi.POST('/orders/lookup', { body });
      if (data) {
        if ('token' in body) keepTabToken(body.token);
        setState({ status: 'found', order: data });
        void browserApi.GET('/shop/info').then(({ data: info }) => {
          setWhatsapp(
            whatsappHref(
              info?.whatsappNumber ?? null,
              `Hi, I have a question about my order ${data.orderNumber}.`,
            ),
          );
        });
        return;
      }
      setError(apiMessage(apiError));
    } catch {
      setError(GENERIC_ERROR);
    }
    setState({ status: 'form' });
  }

  // Reading the fragment and tab storage is only possible in the browser, after the first render.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const token = takeFragmentParams().get('t') ?? readTabToken();
    if (token && TOKEN_PATTERN.test(token)) void lookup({ token });
    else setState({ status: 'form' });
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  if (state.status === 'checking' || state.status === 'loading') {
    return <p className="text-muted-foreground text-sm">Loading your order…</p>;
  }

  if (state.status === 'found') {
    const { order } = state;
    return (
      <div className="flex flex-col gap-6">
        {placed ? (
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">
              Thank you! Your order is placed.
            </h1>
            <p className="text-muted-foreground">
              Please keep {formatTaka(order.total)} in cash ready for the delivery. We may call{' '}
              {order.customer.phone} to confirm before it ships.
              {order.customer.email
                ? ' We have emailed you a link to track this order.'
                : ' Note your order number to track it later.'}
            </p>
          </div>
        ) : (
          <h1 className="text-2xl font-semibold tracking-tight">Your order</h1>
        )}
        <OrderDetails order={order} />
        {whatsapp ? (
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:bg-muted inline-flex h-11 items-center justify-center self-start rounded-md border px-4 text-sm font-medium"
          >
            Ask about this order on WhatsApp
          </a>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Track your order</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Enter your order number and the mobile number you ordered with.
        </p>
      </div>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          setState({ status: 'loading' });
          void lookup({ orderNumber, phone });
        }}
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="order-number">Order number</Label>
          <Input
            id="order-number"
            placeholder="ZC-XXXXXXXX"
            autoCapitalize="characters"
            required
            maxLength={20}
            value={orderNumber}
            onChange={(e) => {
              setOrderNumber(e.target.value);
            }}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="track-phone">Mobile number</Label>
          <Input
            id="track-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            maxLength={20}
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
            }}
          />
        </div>
        {error ? <FormMessage tone="error">{error}</FormMessage> : null}
        <Button type="submit" className="self-start">
          Find my order
        </Button>
      </form>
    </div>
  );
}
