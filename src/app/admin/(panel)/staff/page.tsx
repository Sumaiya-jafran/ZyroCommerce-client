import type { Metadata } from 'next';

import { StaffListAdmin } from '@/components/admin/staff-admin';

export const metadata: Metadata = { title: 'Staff' };

export default function AdminStaffPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Staff</h1>
      <StaffListAdmin />
    </main>
  );
}
