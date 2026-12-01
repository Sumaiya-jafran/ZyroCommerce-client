import Form from 'next/form';
import Image from 'next/image';
import Link from 'next/link';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { SearchIcon } from '@/components/home/icons';
import { getShopInfo } from '@/lib/catalog/data';
import { whatsappHref } from '@/lib/catalog/delivery';

/** The storefront 404 (design J-404). */
export function NotFoundView() {
  return (
    <main className="wrap page">
      <div className="nf">
        <div className="nf-l">
          <div className="nf-num" aria-hidden="true">
            <span>4</span>
            <span>0</span>
            <span>4</span>
          </div>
          <h1 className="disp" style={{ margin: 0, fontSize: 'clamp(44px, 5vw, 76px)' }}>
            This page is offside.
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: 18,
              color: '#5A5C63',
              lineHeight: 1.55,
              maxWidth: '44ch',
            }}
          >
            The link may be old or the jersey may have been archived. Search for your team or head
            back to the shop.
          </p>
          <Form
            action="/shop"
            role="search"
            aria-label="Search jerseys"
            className="srch"
            style={{ maxWidth: 520 }}
          >
            <div className="srch-box" style={{ height: 56 }}>
              <SearchIcon />
              <label htmlFor="nf-q" className="sr">
                Search
              </label>
              <input
                id="nf-q"
                name="q"
                type="search"
                maxLength={100}
                required
                placeholder="Search team, league or player…"
              />
            </div>
          </Form>
          <div className="nf-links">
            <Link href="/">Home</Link>
            <Link href="/shop">All jerseys</Link>
            <Link href="/orders/track">Track order</Link>
            <Suspense fallback={null}>
              <WhatsAppLink />
            </Suspense>
          </div>
        </div>
        <div className="nf-r" aria-hidden="true">
          {/* Decorative brand art shipped with the theme, not catalogue data. */}
          <Image src="/demo/twelfth/retro-94.webp" alt="" width={1000} height={1120} sizes="40vw" />
        </div>
      </div>
    </main>
  );
}

async function WhatsAppLink() {
  await connection();
  const info = await getShopInfo().catch(() => null);
  const href = whatsappHref(
    info?.whatsappNumber ?? null,
    'Hi, I could not find a page on your shop.',
  );
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer">
      WhatsApp us
    </a>
  ) : null;
}
