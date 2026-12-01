import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { CartView } from '@/components/cart/cart-view';
import { Crumbs } from '@/components/store/page-head';
import { getShopInfo } from '@/lib/catalog/data';
import { summariseDelivery } from '@/lib/catalog/delivery';

export const metadata: Metadata = { title: 'Your cart', robots: { index: false } };

export default function CartPage() {
  return (
    <main className="wrap page">
      <Crumbs trail={[{ href: '/', label: 'Home' }]} current="Cart" />
      <Suspense fallback={<CartView />}>
        <CartWithFees />
      </Suspense>
    </main>
  );
}

/** The cheapest delivery fee, for the cart's "From ৳…" estimate. */
async function CartWithFees() {
  await connection();
  const info = await getShopInfo().catch(() => null);
  const fees = info ? summariseDelivery(info).map((d) => d.fee) : [];
  return <CartView minDeliveryFee={fees.length > 0 ? Math.min(...fees) : null} />;
}
