import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { ProductGrid } from '@/components/catalog/product-card';
import { ShopFilters } from '@/components/catalog/shop-filters';
import { GridSkeleton } from '@/components/catalog/skeletons';
import { SortSelect } from '@/components/catalog/sort-select';
import { getFilters, getProducts } from '@/lib/catalog/data';
import { PAGE_SIZE, parseShopParams, shopHref } from '@/lib/catalog/query';

export const metadata: Metadata = {
  title: 'Shop jerseys',
  description: 'Browse football jerseys by team, league, size and price.',
  alternates: { canonical: '/shop' },
};

export default function ShopPage({ searchParams }: PageProps<'/shop'>) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <Suspense fallback={<ShopSkeleton />}>
        <ShopResults searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function ShopSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="bg-muted h-8 w-48 animate-pulse rounded" />
      <GridSkeleton count={8} />
    </div>
  );
}

async function ShopResults({ searchParams }: { searchParams: PageProps<'/shop'>['searchParams'] }) {
  const params = await searchParams;
  const query = parseShopParams(params);
  const [page, filters] = await Promise.all([
    getProducts(query).catch(() => null),
    getFilters().catch(() => null),
  ]);

  const heading = query.q ? `Results for “${query.q}”` : 'All jerseys';
  if (!page || !filters) {
    return (
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{heading}</h1>
        <p className="text-muted-foreground text-sm">
          Products could not be loaded. Please try again shortly.
        </p>
      </div>
    );
  }

  const pages = Math.max(1, Math.ceil(page.total / PAGE_SIZE));
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{heading}</h1>
          <p className="text-muted-foreground text-sm" aria-live="polite">
            {page.total === 1 ? '1 jersey' : `${String(page.total)} jerseys`}
          </p>
        </div>
        <SortSelect value={query.sort} />
      </div>

      <div className="grid gap-8 md:grid-cols-[14rem_1fr]">
        <details className="md:hidden">
          <summary className="cursor-pointer rounded-md border px-4 py-2 text-sm font-medium">
            Filters
          </summary>
          <div className="pt-4">
            <ShopFilters filters={filters} />
          </div>
        </details>
        <aside className="hidden md:block" aria-label="Filters">
          <ShopFilters filters={filters} />
        </aside>

        <div className="flex flex-col gap-8">
          {page.items.length === 0 ? (
            <div className="flex flex-col items-start gap-2 py-8">
              <p className="font-medium">No jerseys match these filters.</p>
              <Link href="/shop" className="text-sm underline underline-offset-4">
                Clear all filters
              </Link>
            </div>
          ) : (
            <ProductGrid products={page.items} priorityCount={4} />
          )}
          {pages > 1 ? <Pagination params={params} page={query.page} pages={pages} /> : null}
        </div>
      </div>
    </div>
  );
}

function Pagination({
  params,
  page,
  pages,
}: {
  params: Record<string, string | string[] | undefined>;
  page: number;
  pages: number;
}) {
  const href = (n: number) => shopHref(params, { page: n === 1 ? undefined : String(n) });
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between text-sm">
      {page > 1 ? (
        <Link href={href(page - 1)} className="rounded-md border px-4 py-2 font-medium" rel="prev">
          Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="text-muted-foreground">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className="rounded-md border px-4 py-2 font-medium" rel="next">
          Next
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
