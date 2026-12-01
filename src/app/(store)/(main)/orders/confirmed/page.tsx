import type { Metadata } from 'next';

import { OrderConfirmed } from '@/components/orders/order-confirmed';

export const metadata: Metadata = { title: 'Order confirmed', robots: { index: false } };

/** Shown right after checkout; the order's secret link arrives in the URL fragment (#t=…). */
export default function OrderConfirmedPage() {
  return (
    <main className="wrap page">
      <OrderConfirmed />
    </main>
  );
}
