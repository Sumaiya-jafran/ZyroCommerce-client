'use client';

import Link from 'next/link';

import { SearchBox } from '@/components/catalog/search-box';
import { useCart } from '@/lib/cart/use-cart';
import { useCustomerSession } from '@/lib/auth/use-customer-session';

/** Storefront header (rendered by the (store) layout, so admin pages never show it). */
export function SiteHeader() {
  const session = useCustomerSession();
  const { cart } = useCart();
  const count = cart?.itemCount ?? 0;
  return (
    <header className="border-b">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <Link href="/" className="font-semibold tracking-tight">
          ZyroCommerce
        </Link>
        <Link href="/shop" className="text-sm font-medium underline-offset-4 hover:underline">
          Shop
        </Link>
        <SearchBox className="order-last w-full sm:order-none sm:ml-auto sm:w-64" />
        <nav aria-label="Account" className="ml-auto flex items-center gap-4 sm:ml-0">
          <Link
            href="/cart"
            className="text-sm font-medium underline-offset-4 hover:underline"
            aria-label={count === 1 ? 'Cart, 1 item' : `Cart, ${String(count)} items`}
          >
            Cart{count > 0 ? <span aria-hidden="true"> ({count})</span> : null}
          </Link>
          {session.status === 'signedIn' ? (
            <Link
              href="/account"
              className="text-sm font-medium underline-offset-4 hover:underline"
            >
              Account
            </Link>
          ) : session.status === 'loading' ? (
            <span className="text-muted-foreground text-sm" aria-hidden="true">
              &nbsp;
            </span>
          ) : (
            <Link href="/login" className="text-sm font-medium underline-offset-4 hover:underline">
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
