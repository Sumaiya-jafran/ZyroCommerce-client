import type { CSSProperties } from 'react';
import Link from 'next/link';

import { POLICY_PAGES } from '@/lib/policies';

/**
 * Storefront footer from the design (J-Main). Links only go to pages that exist; the design's
 * "Sale" and "Size guide" links are left out until there is a sale filter or a size guide page.
 */
export function StoreFooter({
  shopName,
  whatsapp,
  categories,
}: {
  shopName: string;
  whatsapp: string | null;
  categories: { name: string; slug: string }[];
}) {
  const year = new Date().getFullYear();
  return (
    <footer className="ft">
      <div className="wrap">
        <div className="ft-cols">
          <div className="fc">
            <span className="lab">{shopName}</span>
            <p>Club, international and retro jerseys. Delivered across Bangladesh.</p>
            <div className="pays" aria-label="Payment methods">
              <span>Cash on Delivery</span>
            </div>
            <p style={{ fontSize: 13 }}>Online payment will be added in a later release.</p>
          </div>
          <nav className="fc" aria-label="Shop">
            <span className="lab">Shop</span>
            <Link href="/shop?sort=newest">New in</Link>
            {categories.slice(0, 4).map((c) => (
              <Link key={c.slug} href={`/shop?category=${c.slug}`}>
                {c.name}
              </Link>
            ))}
          </nav>
          <nav className="fc" aria-label="Help">
            <span className="lab">Help</span>
            <Link href="/orders/track">Track order</Link>
            {POLICY_PAGES.filter((p) => p.slug === 'delivery' || p.slug === 'returns').map((p) => (
              <Link key={p.slug} href={`/policies/${p.slug}`}>
                {p.short}
              </Link>
            ))}
          </nav>
          <nav className="fc" aria-label="Account">
            <span className="lab">Account</span>
            <Link href="/login">Log in</Link>
            <Link href="/signup">Create account</Link>
            <Link href="/account">Order history</Link>
          </nav>
          <nav className="fc" aria-label="Legal">
            <span className="lab">Legal</span>
            {POLICY_PAGES.filter((p) => p.slug === 'privacy' || p.slug === 'terms').map((p) => (
              <Link key={p.slug} href={`/policies/${p.slug}`}>
                {p.short}
              </Link>
            ))}
            {whatsapp ? (
              <a href={whatsapp} target="_blank" rel="noopener noreferrer">
                WhatsApp
              </a>
            ) : null}
          </nav>
        </div>
        <div
          className="ft-word"
          aria-hidden="true"
          style={{ '--wm-n': Math.max(shopName.length, 7) } as CSSProperties}
        >
          {shopName}
        </div>
        <div className="ft-bot">
          <span>
            © {year} {shopName}
          </span>
          <span>Built by ZeroBoolean</span>
        </div>
      </div>
    </footer>
  );
}
