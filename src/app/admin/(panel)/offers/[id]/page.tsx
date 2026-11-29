import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { OfferEditor } from '@/components/admin/offer-editor';

export const metadata: Metadata = { title: 'Edit offer' };

export default function EditOfferPage({ params }: PageProps<'/admin/offers/[id]'>) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
      <Link href="/admin/offers" className="text-muted-foreground text-sm hover:underline">
        Offers
      </Link>
      <h1 className="mt-1 mb-6 text-2xl font-semibold tracking-tight">Edit offer</h1>
      <Suspense fallback={<p className="text-muted-foreground text-sm">Loading…</p>}>
        <EditorFromParams params={params} />
      </Suspense>
    </main>
  );
}

async function EditorFromParams({ params }: { params: PageProps<'/admin/offers/[id]'>['params'] }) {
  const { id } = await params;
  return <OfferEditor key={id} offerId={id} />;
}
