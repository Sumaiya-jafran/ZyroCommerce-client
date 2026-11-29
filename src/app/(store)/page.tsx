import Link from 'next/link';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { ProductGrid } from '@/components/catalog/product-card';
import { GridSkeleton } from '@/components/catalog/skeletons';
import { FadeIn } from '@/components/motion/fade-in';
import { Button } from '@/components/ui/button';
import { getFilters, getProducts } from '@/lib/catalog/data';

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-12 px-4 py-10 sm:px-6">
      <FadeIn>
        <section className="flex flex-col items-start gap-4">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Wear your team.</h1>
          <p className="text-muted-foreground max-w-prose">
            Club, national and retro football jerseys. Pay Cash on Delivery anywhere in Bangladesh.
          </p>
          <Button asChild>
            <Link href="/shop">Shop all jerseys</Link>
          </Button>
        </section>
      </FadeIn>

      <Suspense fallback={null}>
        <Categories />
      </Suspense>

      <section aria-labelledby="popular-heading" className="flex flex-col gap-6">
        <div className="flex items-baseline justify-between">
          <h2 id="popular-heading" className="text-2xl font-semibold tracking-tight">
            Popular now
          </h2>
          <Link
            href="/shop?sort=popular"
            className="text-sm font-medium underline-offset-4 hover:underline"
          >
            See all
          </Link>
        </div>
        <Suspense fallback={<GridSkeleton count={8} />}>
          <PopularProducts />
        </Suspense>
      </section>
    </main>
  );
}

async function Categories() {
  await connection();
  const filters = await getFilters().catch(() => null);
  const top = filters?.categories.filter((c) => c.parentSlug === null && c.productCount > 0) ?? [];
  if (top.length === 0) return null;
  return (
    <nav aria-label="Categories">
      <ul className="flex flex-wrap gap-2">
        {top.map((c) => (
          <li key={c.slug}>
            <Link
              href={`/shop?category=${c.slug}`}
              className="hover:bg-muted inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium"
            >
              {c.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

async function PopularProducts() {
  await connection();
  const page = await getProducts({ sort: 'popular', page: 1, pageSize: 8 }).catch(() => null);
  if (!page) {
    return (
      <p className="text-muted-foreground text-sm">
        Products could not be loaded. Please try again shortly.
      </p>
    );
  }
  if (page.items.length === 0) {
    return <p className="text-muted-foreground text-sm">New jerseys are coming soon.</p>;
  }
  return <ProductGrid products={page.items} priorityCount={4} />;
}
