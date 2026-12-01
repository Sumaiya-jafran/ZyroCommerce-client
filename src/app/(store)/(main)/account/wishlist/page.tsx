import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { Crumbs } from '@/components/store/page-head';
import { WishlistView } from '@/components/wishlist/wishlist-view';
import { getShopInfo } from '@/lib/catalog/data';
import { whatsappHref } from '@/lib/catalog/delivery';

export const metadata: Metadata = { title: 'Your wishlist', robots: { index: false } };

export default function WishlistPage() {
  return (
    <main className="wrap page">
      <Crumbs
        trail={[
          { href: '/', label: 'Home' },
          { href: '/account', label: 'Account' },
        ]}
        current="Wishlist"
      />
      <Suspense fallback={<WishlistView whatsapp={null} />}>
        <WishlistWithShop />
      </Suspense>
    </main>
  );
}

/** The shop's WhatsApp link, for the restock question on sold-out items. */
async function WishlistWithShop() {
  await connection();
  const info = await getShopInfo().catch(() => null);
  return <WishlistView whatsapp={whatsappHref(info?.whatsappNumber ?? null, 'Hi')} />;
}
