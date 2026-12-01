'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { browserApi } from '@/lib/api/browser';
import { useCustomerSession } from '@/lib/auth/use-customer-session';
import { apiMessage, GENERIC_ERROR } from '@/lib/auth/messages';

import type { Cart, PrintRequest } from './types';

type Result = { ok: true } | { ok: false; message: string };

interface CartContextValue {
  cart: Cart | null;
  status: 'loading' | 'ready' | 'error';
  /** Adds a size, optionally with a name and number to print (R2-3). */
  add: (variantId: string, qty: number, print?: PrintRequest | null) => Promise<Result>;
  /** Changes one cart line (a size, plain or with one print). */
  setQty: (lineId: string, qty: number) => Promise<Result>;
  remove: (lineId: string) => Promise<Result>;
  /** Puts a coupon code on the cart (one per order). */
  applyCoupon: (code: string) => Promise<Result>;
  removeCoupon: () => Promise<Result>;
  reload: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

/**
 * The shopper's cart for the whole storefront. The API holds the cart (guest cookie or account),
 * so this only mirrors it. It reloads when the shopper signs in or out, which is when the API
 * merges a guest cart into the account.
 */
export function CartProvider({ children }: { children: React.ReactNode }) {
  const session = useCustomerSession();
  const [cart, setCart] = useState<Cart | null>(null);
  const [status, setStatus] = useState<CartContextValue['status']>('loading');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (session.status === 'loading') return;
    let cancelled = false;
    browserApi
      .GET('/cart')
      .then(({ data }) => {
        if (cancelled) return;
        if (data) {
          setCart(data);
          setStatus('ready');
        } else setStatus('error');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [session.status, version]);

  const apply = useCallback(
    async (request: Promise<{ data?: Cart; error?: unknown }>): Promise<Result> => {
      try {
        const { data, error } = await request;
        if (data) {
          setCart(data);
          setStatus('ready');
          return { ok: true };
        }
        return { ok: false, message: apiMessage(error) };
      } catch {
        return { ok: false, message: GENERIC_ERROR };
      }
    },
    [],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      status,
      add: (variantId, qty, print) =>
        apply(
          browserApi.POST('/cart/items', {
            body: { variantId, qty, ...(print ? { print } : {}) },
          }),
        ),
      setQty: (lineId, qty) =>
        apply(
          browserApi.PUT('/cart/lines/{lineId}', {
            params: { path: { lineId } },
            body: { qty },
          }),
        ),
      remove: (lineId) =>
        apply(browserApi.DELETE('/cart/lines/{lineId}', { params: { path: { lineId } } })),
      applyCoupon: (code) => apply(browserApi.PUT('/cart/coupon', { body: { code } })),
      removeCoupon: () => apply(browserApi.DELETE('/cart/coupon')),
      reload: () => {
        setVersion((v) => v + 1);
      },
    }),
    [cart, status, apply],
  );

  return <CartContext value={value}>{children}</CartContext>;
}

export function useCart(): CartContextValue {
  const value = useContext(CartContext);
  if (!value) throw new Error('useCart must be used inside CartProvider');
  return value;
}
