import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { StaffDetailAdmin } from '@/components/admin/staff-admin';

export const metadata: Metadata = { title: 'Staff member' };

export default function AdminStaffMemberPage({ params }: PageProps<'/admin/staff/[id]'>) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
      <Link href="/admin/staff" className="text-muted-foreground text-sm hover:underline">
        Staff
      </Link>
      <Suspense fallback={<p className="text-muted-foreground mt-4 text-sm">Loading…</p>}>
        <div className="mt-2">
          <FromParams params={params} />
        </div>
      </Suspense>
    </main>
  );
}

async function FromParams({ params }: { params: PageProps<'/admin/staff/[id]'>['params'] }) {
  const { id } = await params;
  return <StaffDetailAdmin key={id} id={id} />;
}
