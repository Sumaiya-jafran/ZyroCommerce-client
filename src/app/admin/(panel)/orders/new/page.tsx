import type { Metadata } from 'next';
import Link from 'next/link';

import { ManualOrderForm } from '@/components/admin/manual-order-form';

export const metadata: Metadata = { title: 'New order' };

export default function NewOrderPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
      <Link href="/admin/orders" className="text-muted-foreground text-sm hover:underline">
        Orders
      </Link>
      <h1 className="mt-1 mb-6 text-2xl font-semibold tracking-tight">
        New phone or walk-in order
      </h1>
      <ManualOrderForm />
    </main>
  );
}
