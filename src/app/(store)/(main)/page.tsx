import { connection } from 'next/server';
import { Suspense } from 'react';

import { DeliveryAndTrack } from '@/components/home/delivery-track';
import { Hero, type FeaturedJersey } from '@/components/home/hero';
import { KitRail } from '@/components/home/kit-rail';
import {
  BestSellers,
  CategoryTiles,
  HelpBand,
  HowItWorks,
  LeagueRow,
  PrintingBand,
} from '@/components/home/sections';
import { TeamFinder } from '@/components/home/team-finder';
import { OffersBand } from '@/components/offers/offer-banner';
import { FeaturedReviews } from '@/components/reviews/featured-reviews';
import {
  getFeaturedReviews,
  getFilters,
  getLiveOffers,
  getPlaces,
  getProducts,
  getShopInfo,
} from '@/lib/catalog/data';
import { whatsappHref } from '@/lib/catalog/delivery';
import type { ProductCard } from '@/lib/catalog/types';

/** The homepage from the "Twelfth v2" design, filled with the shop's live catalogue. */
export default function HomePage() {
  return (
    <main>
      <Suspense fallback={<Hero featured={null} sizeRange={null} />}>
        <HomeContent />
      </Suspense>
    </main>
  );
}

function featuredFrom(products: ProductCard[]): FeaturedJersey | null {
  const p =
    products.find((x) => x.inStock && x.image && x.hoverImage) ?? products.find((x) => x.image);
  if (!p?.image) return null;
  return {
    front: p.image.url,
    back: p.hoverImage?.url ?? null,
    alt: p.image.altText || p.name,
    href: `/products/${p.slug}`,
  };
}

async function HomeContent() {
  await connection();
  const [info, filters, newest, popular, places, offers, reviews] = await Promise.all([
    getShopInfo().catch(() => null),
    getFilters().catch(() => null),
    getProducts({ sort: 'newest', page: 1, pageSize: 10 }).catch(() => null),
    getProducts({ sort: 'popular', page: 1, pageSize: 4 }).catch(() => null),
    getPlaces().catch(() => null),
    getLiveOffers().catch(() => []),
    getFeaturedReviews().catch(() => []),
  ]);
  const whatsapp = whatsappHref(
    info?.whatsappNumber ?? null,
    'Hi, I have a question about a jersey.',
  );
  const sizes = filters?.sizes ?? [];
  const sizeRange = sizes.length > 1 ? `${sizes[0] ?? ''} – ${sizes.at(-1) ?? ''}` : null;
  const categories = (filters?.categories ?? []).filter(
    (c) => c.parentSlug === null && c.productCount > 0,
  );

  return (
    <>
      <Hero
        featured={featuredFrom([...(popular?.items ?? []), ...(newest?.items ?? [])])}
        sizeRange={sizeRange}
      />
      <OffersBand offers={offers} />
      <LeagueRow leagues={filters?.leagues ?? []} />
      <TeamFinder
        teams={filters?.teams ?? []}
        leagues={filters?.leagues ?? []}
        whatsapp={whatsapp}
      />
      {newest ? (
        <KitRail initial={newest.items} categories={categories} whatsapp={whatsapp} />
      ) : (
        <p className="wrap szhint">Jerseys could not be loaded. Please try again shortly.</p>
      )}
      <CategoryTiles categories={categories} />
      <BestSellers products={popular?.items ?? []} whatsapp={whatsapp} />
      <FeaturedReviews reviews={reviews} />
      <HowItWorks />
      {info ? <DeliveryAndTrack info={info} places={places} /> : null}
      <PrintingBand whatsapp={whatsapp} />
      <HelpBand whatsapp={whatsapp} />
    </>
  );
}
