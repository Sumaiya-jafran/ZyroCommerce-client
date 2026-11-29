import type { Metadata } from 'next';

import { AccountView } from '@/components/account/account-view';

export const metadata: Metadata = { title: 'Your account', robots: { index: false } };

export default function AccountPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Your account</h1>
      <AccountView />
    </main>
  );
}
