import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { BestSellerCard } from '@/components/home/product-tiles';
import { OfferBanner } from '@/components/offers/offer-banner';
import { OfferGrid } from '@/components/offers/offer-grid';
import { getOfferPage, getShopInfo } from '@/lib/catalog/data';
import { whatsappHref } from '@/lib/catalog/delivery';
import { offerHowTo, offerLabel } from '@/lib/offers';

export async function generateMetadata({ params }: PageProps<'/offers/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const page = await getOfferPage(slug).catch(() => null);
  if (!page) return { title: 'Offer not found', robots: { index: false } };
  const { offer } = page;
  const description = offer.description ?? `${offerLabel(offer)}: ${offerHowTo(offer)}`;
  return {
    title: offer.title,
    description,
    alternates: { canonical: `/offers/${offer.slug}` },
    // Offers end; ended pages should not stay in search results.
    ...(page.state === 'ENDED' ? { robots: { index: false } } : {}),
    openGraph: {
      type: 'website',
      title: offer.title,
      description,
      url: `/offers/${offer.slug}`,
      images: offer.banner
        ? [
            {
              url: offer.banner.url,
              width: offer.banner.width,
              height: offer.banner.height,
              alt: offer.banner.altText,
            },
          ]
        : [],
    },
  };
}

/** One offer: banner, countdown, how it works and its jerseys with quick add (FR-R2-03). */
export default function OfferPage({ params }: PageProps<'/offers/[slug]'>) {
  return (
    <main className="wrap sec">
      <Suspense fallback={<p className="szhint">Loading the offer…</p>}>
        <OfferBody params={params} />
      </Suspense>
    </main>
  );
}

async function OfferBody({ params }: { params: PageProps<'/offers/[slug]'>['params'] }) {
  await connection();
  const { slug } = await params;
  const [page, info] = await Promise.all([getOfferPage(slug), getShopInfo().catch(() => null)]);
  if (!page) notFound();
  const whatsapp = whatsappHref(
    info?.whatsappNumber ?? null,
    'Hi, I have a question about an offer.',
  );
  const { offer, state, products } = page;
  return (
    <>
      <OfferBanner offer={offer} as="hero" state={state} priority />
      <section aria-labelledby="offer-products" className="ofb-products">
        <div className="sh">
          <div>
            <span className="lab">{offerLabel(offer)}</span>
            <h2 className="disp" id="offer-products">
              In this <em>offer</em>
            </h2>
            <p className="szhint">{offerHowTo(offer)} The discount is worked out in your cart.</p>
          </div>
          <Link href="/shop" className="btn btn-o">
            All jerseys
          </Link>
        </div>
        {state !== 'LIVE' ? (
          <p className="szhint">
            {state === 'UPCOMING'
              ? 'The jerseys appear here when the offer starts.'
              : 'This offer has ended. Have a look at our other jerseys.'}
          </p>
        ) : products.length === 0 ? (
          <p className="szhint">The jerseys in this offer are not available right now.</p>
        ) : (
          <OfferGrid>
            {products.map((p) => (
              <BestSellerCard key={p.id} p={p} whatsapp={whatsapp} />
            ))}
          </OfferGrid>
        )}
      </section>
    </>
  );
}
