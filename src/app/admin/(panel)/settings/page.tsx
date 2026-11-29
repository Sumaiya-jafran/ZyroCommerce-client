import type { Metadata } from 'next';
import Link from 'next/link';

import { GeneralSettingsForm } from '@/components/admin/general-settings-form';

export const metadata: Metadata = { title: 'Settings' };

export default function AdminSettingsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="mb-2 text-2xl font-semibold tracking-tight">Settings</h1>
      <p className="text-muted-foreground mb-6 text-sm">
        Changes are recorded in the audit log. Delivery fees are on their own page:{' '}
        <Link href="/admin/settings/delivery" className="underline underline-offset-4">
          Delivery fees
        </Link>
        .
      </p>
      <GeneralSettingsForm />
    </main>
  );
}
