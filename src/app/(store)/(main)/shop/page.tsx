import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { ShopBrowser, ShopGrid, ShopPager } from '@/components/catalog/shop-browser';
import { Crumbs, PageHead } from '@/components/store/page-head';
import { getFilters, getProducts, getShopInfo } from '@/lib/catalog/data';
import { whatsappHref } from '@/lib/catalog/delivery';
import { PAGE_SIZE, parseShopParams } from '@/lib/catalog/query';
import type { CatalogFilters, ProductQuery } from '@/lib/catalog/types';

export const metadata: Metadata = {
  title: 'Shop jerseys',
  description: 'Browse football jerseys by team, league, size, colour and price.',
  alternates: { canonical: '/shop' },
};

export default function ShopPage({ searchParams }: PageProps<'/shop'>) {
  return (
    <main className="wrap page">
      <Suspense fallback={<ShopSkeleton />}>
        <ShopResults searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function ShopSkeleton() {
  return (
    <div aria-busy="true">
      <Crumbs trail={[{ href: '/', label: 'Home' }]} current="Jerseys" />
      <PageHead title="All jerseys" sub="Loading jerseys…" />
    </div>
  );
}

/** The heading names what is being browsed: a search, a team, a league, a category or everything. */
function titles(
  query: ProductQuery,
  filters: CatalogFilters | null,
): { heading: string; crumb: string } {
  if (query.q) return { heading: `Results for “${query.q}”`, crumb: 'Search' };
  const team = filters?.teams.find((t) => t.slug === query.team);
  if (team) return { heading: team.name, crumb: team.name };
  const league = filters?.leagues.find((l) => l.slug === query.league);
  if (league) return { heading: league.name, crumb: league.name };
  const category = filters?.categories.find((c) => c.slug === query.category);
  if (category) return { heading: category.name, crumb: category.name };
  return { heading: 'All jerseys', crumb: 'All' };
}

/** Cheapest and dearest price in the shop, in paisa, for the price slider. Null if unknown. */
async function priceBounds(): Promise<{ min: number; max: number } | null> {
  const [low, high] = await Promise.all([
    getProducts({ sort: 'price_asc', page: 1, pageSize: 1 }).catch(() => null),
    getProducts({ sort: 'price_desc', page: 1, pageSize: 1 }).catch(() => null),
  ]);
  const min = low?.items[0]?.price;
  const max = high?.items[0]?.price;
  return min !== undefined && max !== undefined && max > min ? { min, max } : null;
}

async function ShopResults({ searchParams }: { searchParams: PageProps<'/shop'>['searchParams'] }) {
  const params = await searchParams;
  await connection();
  const query = parseShopParams(params);
  const [page, filters, bounds, info] = await Promise.all([
    getProducts(query).catch(() => null),
    getFilters().catch(() => null),
    priceBounds(),
    getShopInfo().catch(() => null),
  ]);
  const { heading, crumb } = titles(query, filters);
  const whatsapp = whatsappHref(
    info?.whatsappNumber ?? null,
    query.q
      ? `Hi, do you have “${query.q}”?`
      : 'Hi, I am looking for a jersey I could not find in the shop.',
  );

  if (!page || !filters) {
    return (
      <>
        <Crumbs
          trail={[
            { href: '/', label: 'Home' },
            { href: '/shop', label: 'Jerseys' },
          ]}
          current={crumb}
        />
        <PageHead title={heading} sub="Jerseys could not be loaded. Please try again shortly." />
      </>
    );
  }

  const pages = Math.max(1, Math.ceil(page.total / PAGE_SIZE));
  const count = page.total === 1 ? '1 jersey' : `${String(page.total)} jerseys`;
  return (
    <>
      <Crumbs
        trail={[
          { href: '/', label: 'Home' },
          { href: '/shop', label: 'Jerseys' },
        ]}
        current={crumb}
      />
      <PageHead title={heading} sub={<span aria-live="polite">{count}</span>} />
      <ShopBrowser filters={filters} bounds={bounds} total={page.total} whatsapp={whatsapp}>
        <ShopGrid
          products={page.items}
          whatsapp={whatsappHref(info?.whatsappNumber ?? null, 'Hi')}
        />
        {pages > 1 ? <ShopPager page={query.page} pages={pages} /> : null}
      </ShopBrowser>
    </>
  );
}
