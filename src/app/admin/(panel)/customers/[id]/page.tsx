import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { CustomerAdmin } from '@/components/admin/customer-admin';

export const metadata: Metadata = { title: 'Customer' };

export default function AdminCustomerPage({ params }: PageProps<'/admin/customers/[id]'>) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
      <Link href="/admin/customers" className="text-muted-foreground text-sm hover:underline">
        Customers
      </Link>
      <Suspense fallback={<p className="text-muted-foreground mt-4 text-sm">Loading…</p>}>
        <div className="mt-2">
          <FromParams params={params} />
        </div>
      </Suspense>
    </main>
  );
}

async function FromParams({ params }: { params: PageProps<'/admin/customers/[id]'>['params'] }) {
  const { id } = await params;
  return <CustomerAdmin key={id} customerId={id} />;
}
