'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import { GENERIC_ERROR } from '@/lib/auth/messages';
import { cn } from '@/lib/utils';

export interface AdminMe {
  user: { name: string; email: string | null; role: 'STAFF' | 'ADMIN' };
  permissions: string[];
  /** setupRequired: the admin must set up two-step sign-in before anything else (A-110). */
  twoFactor: { enabled: boolean; setupRequired: boolean };
}

interface AdminContext {
  me: AdminMe;
  can: (permission: string) => boolean;
  /** Loads the signed-in staff member again, after their sign-in settings change. */
  reload: () => void;
}

const Context = createContext<AdminContext | null>(null);

/** The signed-in staff member. Only for components inside AdminShell. */
export function useAdmin(): AdminContext {
  const value = useContext(Context);
  if (!value) throw new Error('useAdmin must be used inside AdminShell');
  return value;
}

/** Two-step sign-in for the signed-in account (R2-7). */
const SECURITY = '/admin/security';

const LINKS = [
  { href: '/admin', label: 'Home', permission: null },
  { href: '/admin/orders', label: 'Orders', permission: 'ORDERS_VIEW' },
  { href: '/admin/customers', label: 'Customers', permission: 'CUSTOMERS_VIEW_LIMITED' },
  { href: '/admin/products', label: 'Products', permission: 'PRODUCTS_MANAGE' },
  { href: '/admin/stock', label: 'Stock', permission: 'STOCK_MANAGE' },
  { href: '/admin/offers', label: 'Offers', permission: 'OFFERS_MANAGE' },
  { href: '/admin/coupons', label: 'Coupons', permission: 'OFFERS_MANAGE' },
  { href: '/admin/reviews', label: 'Reviews', permission: 'REVIEWS_MANAGE' },
  { href: '/admin/reports', label: 'Reports', permission: 'REPORTS_LIMITED' },
  { href: '/admin/staff', label: 'Staff', permission: 'STAFF_MANAGE' },
  { href: '/admin/audit', label: 'Audit log', permission: 'STAFF_MANAGE' },
  { href: '/admin/settings', label: 'Settings', permission: 'SETTINGS_MANAGE' },
] as const;

/**
 * Signed-in admin pages. Loads the staff member once and shows only the links their permissions
 * allow. Hiding a link is a convenience: the API checks the permission on every request.
 */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [me, setMe] = useState<AdminMe | null>(null);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);
  const mustSetUp = me?.twoFactor.setupRequired === true && !pathname.startsWith(SECURITY);

  useEffect(() => {
    if (mustSetUp) router.replace(SECURITY);
  }, [mustSetUp, router]);

  useEffect(() => {
    let cancelled = false;
    void browserApi
      .GET('/admin/auth/me')
      .then(({ data, response }) => {
        if (cancelled) return;
        if (data) setMe(data);
        else if (response.status === 401) router.replace('/admin/login');
        else setError(true);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [router, version]);

  if (error) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-10">
        <FormMessage tone="error">{GENERIC_ERROR}</FormMessage>
      </div>
    );
  }
  if (!me || mustSetUp) {
    return <p className="text-muted-foreground px-4 py-10 text-center text-sm">Loading…</p>;
  }

  const can = (permission: string) => me.permissions.includes(permission);
  // Until a required two-step set-up is done, the API refuses everything else, so hide it.
  const links = me.twoFactor.setupRequired
    ? []
    : LINKS.filter((l) => l.permission === null || can(l.permission));
  const current = (href: string) =>
    href === '/admin' ? pathname === '/admin' : pathname.startsWith(href);

  async function signOut() {
    await browserApi.POST('/admin/auth/logout');
    router.replace('/admin/login');
  }

  return (
    <Context.Provider
      value={{
        me,
        can,
        reload: () => {
          setVersion((v) => v + 1);
        },
      }}
    >
      <header className="bg-background border-b print:hidden">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
          <Link href="/admin" className="font-semibold">
            ZyroCommerce admin
          </Link>
          <nav
            aria-label="Admin"
            className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto"
          >
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={current(l.href) ? 'page' : undefined}
                className={cn(
                  'rounded-md px-3 py-2 text-sm whitespace-nowrap',
                  current(l.href) ? 'bg-muted font-medium' : 'text-muted-foreground hover:bg-muted',
                )}
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <Link
              href={SECURITY}
              aria-current={current(SECURITY) ? 'page' : undefined}
              className={cn(
                'rounded-md px-3 py-2 text-sm',
                current(SECURITY) ? 'bg-muted font-medium' : 'text-muted-foreground hover:bg-muted',
              )}
            >
              Security
            </Link>
            <Button variant="ghost" size="sm" onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
        </div>
      </header>
      {children}
    </Context.Provider>
  );
}

/** Shown when the staff member lacks the permission a page needs. */
export function NoPermission({ what }: { what: string }) {
  return <FormMessage tone="error">You do not have permission to {what}.</FormMessage>;
}
