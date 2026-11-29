import type { Metadata } from 'next';
import { Suspense } from 'react';

import { OrderInvoice } from '@/components/admin/order-invoice';

export const metadata: Metadata = { title: 'Invoice' };

export default function InvoicePage({ params }: PageProps<'/admin/orders/[id]/invoice'>) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 print:max-w-none print:p-0">
      <Suspense fallback={<p className="text-muted-foreground text-sm">Loading…</p>}>
        <FromParams params={params} />
      </Suspense>
    </main>
  );
}

async function FromParams({
  params,
}: {
  params: PageProps<'/admin/orders/[id]/invoice'>['params'];
}) {
  const { id } = await params;
  return <OrderInvoice orderId={id} />;
}
