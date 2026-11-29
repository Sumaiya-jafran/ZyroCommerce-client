import { Suspense } from 'react';

import { AdminShell } from '@/components/admin/admin-shell';

export default function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={<p className="text-muted-foreground px-4 py-10 text-center text-sm">Loading…</p>}
    >
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
