import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { AccountOrder } from '@/components/account/account-order';

export const metadata: Metadata = { title: 'Order', robots: { index: false } };

export default function AccountOrderPage({ params }: PageProps<'/account/orders/[orderNumber]'>) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6">
      <Link href="/account" className="text-muted-foreground text-sm hover:underline">
        Your account
      </Link>
      <Suspense fallback={<p className="text-muted-foreground mt-4 text-sm">Loading…</p>}>
        <OrderFromParams params={params} />
      </Suspense>
    </main>
  );
}

async function OrderFromParams({
  params,
}: {
  params: PageProps<'/account/orders/[orderNumber]'>['params'];
}) {
  const { orderNumber } = await params;
  return <AccountOrder orderNumber={orderNumber} />;
}
