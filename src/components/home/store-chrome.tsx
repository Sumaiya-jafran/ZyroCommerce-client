import Link from 'next/link';
import { connection } from 'next/server';

import { OfferBar } from '@/components/offers/offer-bar';
import { getFilters, getLiveOffers, getShopInfo } from '@/lib/catalog/data';
import { DEFAULT_SHOP_NAME } from '@/lib/brand';
import { whatsappHref } from '@/lib/catalog/delivery';
import type { CatalogFilters, ShopInfo } from '@/lib/catalog/types';

import { BottomNav } from './bottom-nav';
import { StoreFooter } from './store-footer';
import { StoreHeader, type HeaderData } from './store-header';

/** Shop details and filters for the header and footer; missing data never breaks the page. */
async function chromeData(): Promise<{ info: ShopInfo | null; filters: CatalogFilters | null }> {
  await connection();
  const [info, filters] = await Promise.all([
    getShopInfo().catch(() => null),
    getFilters().catch(() => null),
  ]);
  return { info, filters };
}

function topCategories(filters: CatalogFilters | null) {
  return (filters?.categories ?? [])
    .filter((c) => c.parentSlug === null && c.productCount > 0)
    .map((c) => ({ name: c.name, slug: c.slug }));
}

export async function StoreHeaderSection() {
  const { info, filters } = await chromeData();
  const data: HeaderData = {
    shopName: info?.shopName ?? DEFAULT_SHOP_NAME,
    whatsapp: whatsappHref(info?.whatsappNumber ?? null, 'Hi, I have a question about a jersey.'),
    freeDeliveryThreshold: info?.freeDeliveryThreshold ?? null,
    categories: topCategories(filters),
    teams: filters?.teams ?? [],
    leagues: filters?.leagues ?? [],
  };
  const offers = (await getLiveOffers().catch(() => [])).filter((o) => o.showInAnnouncementBar);
  return (
    <>
      {offers.length > 0 ? <OfferBar offers={offers} /> : null}
      <StoreHeader data={data} />
    </>
  );
}

export async function StoreFooterSection() {
  const { info, filters } = await chromeData();
  const shopName = info?.shopName ?? DEFAULT_SHOP_NAME;
  const categories = topCategories(filters);
  // Live offers come ending soonest first; the bottom bar links the first one.
  const [offer] = await getLiveOffers().catch(() => []);
  return (
    <>
      <StoreFooter
        shopName={shopName}
        whatsapp={whatsappHref(info?.whatsappNumber ?? null, 'Hi, I have a question.')}
        categories={categories}
      />
      <BottomNav
        data={{
          shopName,
          categories,
          offer: offer ? { slug: offer.slug, title: offer.title } : null,
        }}
      />
    </>
  );
}

/** Shown for a moment while shop details load: the same height, so nothing jumps. */
export function StoreHeaderFallback() {
  return (
    <header className="hdr" aria-busy="true">
      <div className="wrap">
        <Link href="/" className="logo">
          <span className="disp">{DEFAULT_SHOP_NAME}</span>
        </Link>
      </div>
    </header>
  );
}
