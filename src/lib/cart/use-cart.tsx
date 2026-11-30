'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { browserApi } from '@/lib/api/browser';
import { useCustomerSession } from '@/lib/auth/use-customer-session';
import { apiMessage, GENERIC_ERROR } from '@/lib/auth/messages';

import type { Cart } from './types';

type Result = { ok: true } | { ok: false; message: string };

interface CartContextValue {
  cart: Cart | null;
  status: 'loading' | 'ready' | 'error';
  add: (variantId: string, qty: number) => Promise<Result>;
  setQty: (variantId: string, qty: number) => Promise<Result>;
  remove: (variantId: string) => Promise<Result>;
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
      add: (variantId, qty) => apply(browserApi.POST('/cart/items', { body: { variantId, qty } })),
      setQty: (variantId, qty) =>
        apply(
          browserApi.PUT('/cart/items/{variantId}', {
            params: { path: { variantId } },
            body: { qty },
          }),
        ),
      remove: (variantId) =>
        apply(browserApi.DELETE('/cart/items/{variantId}', { params: { path: { variantId } } })),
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
