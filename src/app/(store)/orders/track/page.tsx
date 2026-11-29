import type { Metadata } from 'next';
import { Suspense } from 'react';

import { TrackOrder } from '@/components/orders/track-order';

export const metadata: Metadata = { title: 'Track your order', robots: { index: false } };

export default function TrackOrderPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6">
      <Suspense fallback={<p className="text-muted-foreground text-sm">Loading…</p>}>
        <TrackOrder />
      </Suspense>
    </main>
  );
}
