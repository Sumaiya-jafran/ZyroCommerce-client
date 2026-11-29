import type { Metadata } from 'next';
import Link from 'next/link';

import { DeliverySettingsForm } from '@/components/admin/delivery-settings-form';

export const metadata: Metadata = { title: 'Delivery fees' };

export default function DeliverySettingsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
      <Link href="/admin" className="text-muted-foreground text-sm hover:underline">
        Admin
      </Link>
      <h1 className="mt-1 mb-2 text-2xl font-semibold tracking-tight">Delivery fees</h1>
      <p className="text-muted-foreground mb-6 text-sm">
        The default fee applies to every district without its own fee. Amounts are in taka. Changes
        apply to new orders only and are recorded in the audit log.
      </p>
      <DeliverySettingsForm />
    </main>
  );
}
