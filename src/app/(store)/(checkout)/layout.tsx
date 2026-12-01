import Link from 'next/link';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { ShopLogo as Logo } from '@/components/store/logo';
import { DEFAULT_SHOP_NAME } from '@/lib/brand';
import { getShopInfo } from '@/lib/catalog/data';

/**
 * Checkout keeps the shopper on the order (design J-Checkout): a slim bar with the logo, "Secure
 * checkout" and a way back to the cart; no menus, search or footer columns.
 */
export default function CheckoutLayout({ children }: LayoutProps<'/'>) {
  return (
    <>
      <header className="co-hdr">
        <div className="wrap">
          <Suspense fallback={<Logo name={DEFAULT_SHOP_NAME} />}>
            <ShopLogo />
          </Suspense>
          <span className="secure">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V8a4 4 0 018 0v3" />
            </svg>
            Secure checkout
          </span>
          <Link href="/cart" className="linkbtn" style={{ color: '#101114' }}>
            Back to cart
          </Link>
        </div>
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
      <div className="ft-bot wrap" style={{ color: '#5A5C63', width: '100%' }}>
        <span>Cash on Delivery across Bangladesh</span>
        <span>
          <Link href="/policies/delivery">Delivery</Link> ·{' '}
          <Link href="/policies/returns">Returns</Link> ·{' '}
          <Link href="/policies/privacy">Privacy</Link>
        </span>
      </div>
    </>
  );
}

async function ShopLogo() {
  await connection();
  const info = await getShopInfo().catch(() => null);
  return <Logo name={info?.shopName ?? DEFAULT_SHOP_NAME} />;
}
