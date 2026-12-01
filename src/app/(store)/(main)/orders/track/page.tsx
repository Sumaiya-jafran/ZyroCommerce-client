import type { Metadata } from 'next';

import { TrackOrder } from '@/components/orders/track-order';
import { Crumbs } from '@/components/store/page-head';

export const metadata: Metadata = { title: 'Track your order', robots: { index: false } };

export default function TrackOrderPage() {
  return (
    <main className="wrap page">
      <Crumbs trail={[{ href: '/', label: 'Home' }]} current="Track order" />
      <TrackOrder />
    </main>
  );
}
