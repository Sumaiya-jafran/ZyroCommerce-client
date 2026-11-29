'use client';

import Link from 'next/link';

import { SearchBox } from '@/components/catalog/search-box';
import { useCustomerSession } from '@/lib/auth/use-customer-session';

/** Storefront header (rendered by the (store) layout, so admin pages never show it). */
export function SiteHeader() {
  const session = useCustomerSession();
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
        <nav aria-label="Account" className="ml-auto sm:ml-0">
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
