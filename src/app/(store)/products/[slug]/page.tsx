import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { ProductGrid } from '@/components/catalog/product-card';
import { ProductImage } from '@/components/catalog/product-image';
import { SizeChart } from '@/components/catalog/size-chart';
import { VariantPicker } from '@/components/catalog/variant-picker';
import { OfferCallout } from '@/components/offers/offer-callout';
import { getProduct, getRelatedProducts, getShopInfo } from '@/lib/catalog/data';
import { jsonLd, summariseDelivery, whatsappHref } from '@/lib/catalog/delivery';
import type { ProductDetail } from '@/lib/catalog/types';
import { formatTaka } from '@/lib/money';
import { SHOP_NAME, SITE_URL } from '@/lib/site';

export async function generateMetadata({
  params,
}: PageProps<'/products/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug).catch(() => null);
  if (!product) return { title: 'Product not found', robots: { index: false } };
  const description = product.seoDescription ?? product.description.slice(0, 160);
  const image = product.images[0];
  return {
    title: product.seoTitle ?? product.name,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      type: 'website',
      title: product.name,
      description,
      url: `/products/${product.slug}`,
      images: image
        ? [{ url: image.url, width: image.width, height: image.height, alt: image.altText }]
        : [],
    },
  };
}

export default function ProductPage({ params }: PageProps<'/products/[slug]'>) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <Suspense fallback={<ProductSkeleton />}>
        <ProductView params={params} />
      </Suspense>
      <Suspense fallback={null}>
        <RelatedProducts params={params} />
      </Suspense>
    </main>
  );
}

function ProductSkeleton() {
  return (
    <div className="grid gap-8 md:grid-cols-2" aria-busy="true">
      <div className="bg-muted aspect-square animate-pulse rounded-lg" />
      <div className="flex flex-col gap-4">
        <div className="bg-muted h-8 w-3/4 animate-pulse rounded" />
        <div className="bg-muted h-6 w-1/4 animate-pulse rounded" />
      </div>
    </div>
  );
}

async function ProductView({ params }: { params: PageProps<'/products/[slug]'>['params'] }) {
  const { slug } = await params;
  const [product, info] = await Promise.all([getProduct(slug), getShopInfo().catch(() => null)]);
  if (!product) notFound();

  const delivery = info ? summariseDelivery(info) : [];
  const url = `${SITE_URL}/products/${product.slug}`;
  const whatsapp = whatsappHref(
    info?.whatsappNumber ?? null,
    `Hi ${SHOP_NAME}, I have a question about ${product.name}: ${url}`,
  );
  const [hero, ...rest] = product.images;

  return (
    <article className="grid gap-8 md:grid-cols-2 md:gap-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(structuredData(product, url)) }}
      />

      <div className="flex flex-col gap-3">
        <ProductImage
          image={hero ?? null}
          priority
          sizes="(min-width: 768px) 50vw, 100vw"
          className="rounded-lg"
        />
        {rest.length > 0 ? (
          <ul className="grid grid-cols-4 gap-3">
            {rest.map((image) => (
              <li key={image.url}>
                <ProductImage image={image} sizes="12vw" className="rounded-md" />
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="flex flex-col gap-6">
        <nav aria-label="Breadcrumb" className="text-muted-foreground text-sm">
          <ol className="flex flex-wrap gap-1">
            <li>
              <Link href="/shop" className="hover:underline">
                Shop
              </Link>
              <span aria-hidden="true"> / </span>
            </li>
            <li>
              <Link href={`/shop?category=${product.category.slug}`} className="hover:underline">
                {product.category.name}
              </Link>
            </li>
          </ol>
        </nav>
        <div className="flex flex-col gap-1">
          {product.team ? (
            <p className="text-muted-foreground text-sm">{product.team.name}</p>
          ) : null}
          <h1 className="text-3xl font-semibold tracking-tight">{product.name}</h1>
        </div>

        {product.offer ? <OfferCallout offer={product.offer} /> : null}

        <VariantPicker product={product} />

        {delivery.length > 0 ? (
          <section aria-labelledby="delivery-heading" className="flex flex-col gap-1 text-sm">
            <h2 id="delivery-heading" className="font-medium">
              Cash on Delivery
            </h2>
            <ul className="text-muted-foreground">
              {delivery.map((d) => (
                <li key={d.label}>
                  Delivery, {d.label}: {formatTaka(d.fee)}
                </li>
              ))}
              {info?.freeDeliveryThreshold != null ? (
                <li>Free delivery on orders of {formatTaka(info.freeDeliveryThreshold)} or more</li>
              ) : null}
            </ul>
          </section>
        ) : null}

        {whatsapp ? (
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:bg-muted inline-flex h-11 items-center justify-center rounded-md border px-4 text-sm font-medium"
          >
            Ask on WhatsApp
          </a>
        ) : null}

        {product.sizeChart ? <SizeChart chart={product.sizeChart} /> : null}

        <section aria-labelledby="description-heading" className="flex flex-col gap-2">
          <h2 id="description-heading" className="font-medium">
            Description
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed whitespace-pre-line">
            {product.description}
          </p>
        </section>
      </div>
    </article>
  );
}

/** Streams in after the product itself; a failure here never breaks the page. */
async function RelatedProducts({ params }: { params: PageProps<'/products/[slug]'>['params'] }) {
  const { slug } = await params;
  const items = await getRelatedProducts(slug).catch(() => []);
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="related-heading" className="mt-16 flex flex-col gap-6">
      <h2 id="related-heading" className="text-xl font-semibold tracking-tight">
        You may also like
      </h2>
      <ProductGrid products={items} />
    </section>
  );
}

/** schema.org Product with an AggregateOffer across variants (prices in taka, currency BDT). */
function structuredData(product: ProductDetail, url: string) {
  const prices = product.variants.map((v) => v.price);
  const toTaka = (paisa: number) => (paisa / 100).toFixed(2);
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    url,
    sku: product.variants[0]?.sku,
    image: product.images.map((i) => new URL(i.url, url).toString()),
    ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand.name } } : {}),
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'BDT',
      lowPrice: toTaka(prices.length ? Math.min(...prices) : product.price),
      highPrice: toTaka(prices.length ? Math.max(...prices) : product.price),
      offerCount: product.variants.length,
      availability: product.inStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
    },
  };
}
