'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useCustomerSession } from '@/lib/auth/use-customer-session';

/** Storefront header. Hidden on admin pages, which have their own sign-in. */
export function SiteHeader() {
  const pathname = usePathname();
  if (pathname.startsWith('/admin')) return null;
  return <StorefrontHeader />;
}

function StorefrontHeader() {
  const session = useCustomerSession();
  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="font-semibold tracking-tight">
          ZyroCommerce
        </Link>
        <nav aria-label="Account">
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
