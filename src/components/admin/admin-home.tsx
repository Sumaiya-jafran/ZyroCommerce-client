'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import { GENERIC_ERROR } from '@/lib/auth/messages';

interface Me {
  user: { name: string; email: string | null; role: 'STAFF' | 'ADMIN' };
  permissions: string[];
}

const PERMISSION_LABELS: Record<string, string> = {
  PRODUCTS_MANAGE: 'Manage products',
  STOCK_MANAGE: 'Manage stock',
  ORDERS_VIEW: 'View orders',
  ORDERS_UPDATE: 'Update orders',
  ORDERS_CREATE_MANUAL: 'Create manual orders',
  CUSTOMERS_VIEW_FULL: 'View customers (full)',
  CUSTOMERS_VIEW_LIMITED: 'View customers (limited)',
  COURIERS_MANAGE: 'Manage couriers',
  REPORTS_FULL: 'Reports (full)',
  REPORTS_LIMITED: 'Reports (limited)',
  REFUNDS_MANAGE: 'Record refunds',
  STAFF_MANAGE: 'Manage staff',
  SETTINGS_MANAGE: 'Manage settings',
};

/** Placeholder admin home: the UI mirrors permissions, the API enforces them. */
export function AdminHome() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void browserApi.GET('/admin/auth/me').then(({ data, response }) => {
      if (cancelled) return;
      if (data) setMe(data);
      else if (response.status === 401) router.replace('/admin/login');
      else setError(true);
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function signOut() {
    await browserApi.POST('/admin/auth/logout');
    router.replace('/admin/login');
  }

  if (error) return <FormMessage tone="error">{GENERIC_ERROR}</FormMessage>;
  if (!me) return <p className="text-muted-foreground text-sm">Loading…</p>;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-muted-foreground text-sm">
          {me.user.role === 'ADMIN' ? 'Admin' : 'Staff'}
        </p>
        <h2 className="text-xl font-semibold">{me.user.name}</h2>
      </div>
      <section aria-labelledby="perm-heading">
        <h3 id="perm-heading" className="mb-2 font-medium">
          Your permissions
        </h3>
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {me.permissions.map((p) => (
            <li key={p}>{PERMISSION_LABELS[p] ?? p}</li>
          ))}
        </ul>
      </section>
      {me.permissions.includes('SETTINGS_MANAGE') ? (
        <nav aria-label="Settings">
          <Link
            href="/admin/settings/delivery"
            className="text-sm font-medium underline underline-offset-4"
          >
            Delivery fees
          </Link>
        </nav>
      ) : null}
      <p className="text-muted-foreground text-sm">
        Products and orders arrive in later milestones.
      </p>
      <Button variant="secondary" className="self-start" onClick={() => void signOut()}>
        Sign out
      </Button>
    </div>
  );
}
