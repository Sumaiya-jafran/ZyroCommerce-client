import type { Metadata } from 'next';
import Link from 'next/link';

import { OfferEditor } from '@/components/admin/offer-editor';

export const metadata: Metadata = { title: 'New offer' };

export default function NewOfferPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
      <Link href="/admin/offers" className="text-muted-foreground text-sm hover:underline">
        Offers
      </Link>
      <h1 className="mt-1 mb-6 text-2xl font-semibold tracking-tight">New offer</h1>
      <OfferEditor />
    </main>
  );
}
