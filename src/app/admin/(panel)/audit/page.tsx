import type { Metadata } from 'next';
import { Suspense } from 'react';

import { AuditList } from '@/components/admin/audit-list';

export const metadata: Metadata = { title: 'Audit log' };

export default function AdminAuditPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="mb-2 text-2xl font-semibold tracking-tight">Audit log</h1>
      <p className="text-muted-foreground mb-6 text-sm">
        Every change to prices, stock, orders, refunds, permissions and settings, with who made it
        and when. Entries cannot be edited or deleted. Personal details are hidden.
      </p>
      <Suspense fallback={<p className="text-muted-foreground text-sm">Loading…</p>}>
        <AuditList />
      </Suspense>
    </main>
  );
}
