import type { Metadata } from 'next';
import { Suspense } from 'react';

import { BulkInvoices } from '@/components/admin/order-invoice';

export const metadata: Metadata = { title: 'Invoices' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Invoices for the orders selected on the list, one per printed page (R2-6, FR-R2-22). */
export default function BulkInvoicePage({ searchParams }: PageProps<'/admin/orders/invoices'>) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 print:max-w-none print:p-0">
      <Suspense fallback={<p className="text-muted-foreground text-sm">Loading…</p>}>
        <FromParams searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function FromParams({
  searchParams,
}: {
  searchParams: PageProps<'/admin/orders/invoices'>['searchParams'];
}) {
  const raw = (await searchParams).ids;
  const text = Array.isArray(raw) ? raw.join(',') : (raw ?? '');
  const ids = [...new Set(text.split(',').filter((id) => UUID.test(id)))];
  return <BulkInvoices orderIds={ids} />;
}
