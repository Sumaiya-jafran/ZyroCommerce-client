import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { OrderAdmin } from '@/components/admin/order-admin';

export const metadata: Metadata = { title: 'Order' };

export default function AdminOrderPage({ params }: PageProps<'/admin/orders/[id]'>) {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
      <Link href="/admin/orders" className="text-muted-foreground text-sm hover:underline">
        Orders
      </Link>
      <Suspense fallback={<p className="text-muted-foreground mt-4 text-sm">Loading…</p>}>
        <div className="mt-2">
          <FromParams params={params} />
        </div>
      </Suspense>
    </main>
  );
}

async function FromParams({ params }: { params: PageProps<'/admin/orders/[id]'>['params'] }) {
  const { id } = await params;
  return <OrderAdmin key={id} orderId={id} />;
}
