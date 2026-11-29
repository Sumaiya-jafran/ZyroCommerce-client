import type { Metadata } from 'next';

import { OrderList } from '@/components/admin/order-list';

export const metadata: Metadata = { title: 'Orders' };

export default function AdminOrdersPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Orders</h1>
      <OrderList />
    </main>
  );
}
