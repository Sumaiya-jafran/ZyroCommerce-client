import type { Metadata } from 'next';

import { ReportsView } from '@/components/admin/reports-view';

export const metadata: Metadata = { title: 'Reports' };

export default function AdminReportsPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Reports</h1>
      <ReportsView />
    </main>
  );
}
