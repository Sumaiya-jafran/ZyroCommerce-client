import type { Metadata } from 'next';

import { CustomerList } from '@/components/admin/customer-list';

export const metadata: Metadata = { title: 'Customers' };

export default function AdminCustomersPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Customers</h1>
      <CustomerList />
    </main>
  );
}
