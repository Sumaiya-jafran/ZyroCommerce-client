'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { BestSellerCard } from '@/components/home/product-tiles';
import { PageHead } from '@/components/store/page-head';
import { browserApi } from '@/lib/api/browser';
import { GENERIC_ERROR } from '@/lib/auth/messages';
import { useCustomerSession } from '@/lib/auth/use-customer-session';
import type { paths } from '@/lib/api/schema';
import { useWishlist } from '@/lib/wishlist/use-wishlist';

type Wishlist = paths['/account/wishlist']['get']['responses'][200]['content']['application/json'];
type Item = Wishlist['items'][number];

const count = (n: number) => (n === 1 ? '1 saved jersey' : `${String(n)} saved jerseys`);

/**
 * The customer's wishlist (R2-4, FR-R2-15): saved products newest first, with stock, sizes that
 * came back in stock, and products the shop no longer sells. Tapping a heart removes the product
 * from this page at once.
 */
export function WishlistView({ whatsapp }: { whatsapp: string | null }) {
  const router = useRouter();
  const session = useCustomerSession();
  const wishlist = useWishlist();
  const [data, setData] = useState<Wishlist | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (session.status === 'signedOut') router.replace('/login?returnTo=/account/wishlist');
    if (session.status !== 'signedIn') return;
    let cancelled = false;
    browserApi
      .GET('/account/wishlist')
      .then(({ data: body }) => {
        if (cancelled) return;
        if (body) setData(body);
        else setFailed(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [session.status, router]);

  // Items whose heart was tapped off disappear; the server list stays the source for the rest.
  const items = useMemo(() => {
    if (!data) return [];
    if (wishlist.status !== 'ready') return data.items;
    const saved = new Set(wishlist.ids);
    return data.items.filter((i) => saved.has(i.productId));
  }, [data, wishlist.status, wishlist.ids]);

  const back = items.filter((i) => i.backInStockSizes.length > 0).length;
  const head = (
    <PageHead
      title="Your wishlist"
      sub={
        data && items.length > 0
          ? `${count(items.length)}${back > 0 ? ` · ${String(back)} back in stock` : ''}`
          : null
      }
      action={
        <Link href="/account" className="linkbtn" style={{ color: '#101114' }}>
          Your account
        </Link>
      }
    />
  );

  if (session.status === 'error' || failed) {
    return (
      <>
        {head}
        <div className="notice warn" role="alert">
          <div>{GENERIC_ERROR}</div>
        </div>
      </>
    );
  }
  if (!data) {
    return (
      <>
        {head}
        <p className="small" aria-busy="true">
          Loading your wishlist…
        </p>
      </>
    );
  }
  if (items.length === 0) {
    return (
      <>
        {head}
        <div className="empty">
          <span className="big" aria-hidden="true">
            0
          </span>
          <h2 className="disp" style={{ margin: 0, fontSize: 44 }}>
            Nothing saved yet.
          </h2>
          <p style={{ margin: 0, color: '#5A5C63' }}>
            Tap the heart on any jersey to keep it here. We show you when a sold-out size is back.
          </p>
          <Link href="/shop" className="btn">
            Shop jerseys
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      {head}
      <div className="pgrid wl-grid">
        {items.map((item) =>
          item.product ? (
            <BestSellerCard
              key={item.productId}
              p={item.product}
              whatsapp={whatsapp}
              badge={<BackInStock item={item} />}
            />
          ) : (
            <Unavailable key={item.productId} item={item} />
          ),
        )}
      </div>
      {items.length >= data.max ? (
        <p className="small" style={{ marginTop: 20 }}>
          Your wishlist is full ({data.max} jerseys). Remove one to save another.
        </p>
      ) : null}
    </>
  );
}

function BackInStock({ item }: { item: Item }) {
  const sizes = item.backInStockSizes;
  if (sizes.length === 0) return null;
  return (
    <span className="wl-back">
      <i aria-hidden="true" />
      Back in stock: {sizes.length > 4 ? `${String(sizes.length)} sizes` : sizes.join(', ')}
    </span>
  );
}

/** A saved product the shop took off the store: it can only be removed. */
function Unavailable({ item }: { item: Item }) {
  const wishlist = useWishlist();
  const [error, setError] = useState<string | null>(null);
  return (
    <article className="pc wl-gone">
      <div className="pimg wl-gone-img">
        <span>No longer sold</span>
      </div>
      <span className="pc-nm">{item.name}</span>
      <p className="small" style={{ margin: 0 }}>
        The shop has taken this jersey off the store.
      </p>
      {error ? (
        <p className="small" role="alert" style={{ margin: 0, color: '#b42318' }}>
          {error}
        </p>
      ) : null}
      <button
        type="button"
        className="linkbtn"
        style={{ color: '#101114', alignSelf: 'flex-start' }}
        onClick={() => {
          setError(null);
          void wishlist.toggle(item.productId).then((r) => {
            if (!r.ok && !('signIn' in r)) setError(r.message);
          });
        }}
      >
        Remove from wishlist
      </button>
    </article>
  );
}
