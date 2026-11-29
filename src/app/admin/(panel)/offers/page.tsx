import type { Metadata } from 'next';

import { OfferList } from '@/components/admin/offer-list';

export const metadata: Metadata = { title: 'Offers' };

export default function AdminOffersPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Offers</h1>
      <OfferList />
    </main>
  );
}
