'use client';

import Link from 'next/link';

import { useAdmin } from './admin-shell';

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

const SHORTCUTS = [
  {
    href: '/admin/orders',
    label: 'Orders',
    text: 'Confirm, pack and ship orders',
    permission: 'ORDERS_VIEW',
  },
  {
    href: '/admin/orders?queue=phone-confirm',
    label: 'Phone checks',
    text: 'Risky orders to call first',
    permission: 'ORDERS_UPDATE',
  },
  {
    href: '/admin/customers',
    label: 'Customers',
    text: 'Order history, notes, blocking',
    permission: 'CUSTOMERS_VIEW_LIMITED',
  },
  {
    href: '/admin/products',
    label: 'Products',
    text: 'Add, edit and publish jerseys',
    permission: 'PRODUCTS_MANAGE',
  },
  {
    href: '/admin/stock',
    label: 'Stock',
    text: 'Low stock and returned units',
    permission: 'STOCK_MANAGE',
  },
  {
    href: '/admin/settings/delivery',
    label: 'Delivery fees',
    text: 'Fees by district',
    permission: 'SETTINGS_MANAGE',
  },
];

/** Admin home: the UI mirrors permissions, the API enforces them. */
export function AdminHome() {
  const { me, can } = useAdmin();
  const shortcuts = SHORTCUTS.filter((s) => can(s.permission));

  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="text-muted-foreground text-sm">
          {me.user.role === 'ADMIN' ? 'Admin' : 'Staff'}
        </p>
        <h2 className="text-xl font-semibold">{me.user.name}</h2>
      </div>
      {shortcuts.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shortcuts.map((s) => (
            <li key={s.href}>
              <Link
                href={s.href}
                className="bg-background hover:border-foreground/30 block rounded-lg border p-4"
              >
                <span className="font-medium">{s.label}</span>
                <span className="text-muted-foreground block text-sm">{s.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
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
    </div>
  );
}
