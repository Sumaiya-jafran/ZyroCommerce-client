import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { ProductBuy } from '@/components/catalog/product-buy';
import { ProductDetails } from '@/components/catalog/product-details';
import { ProductGallery } from '@/components/catalog/product-gallery';
import { WhatsAppIcon } from '@/components/home/icons';
import { BestSellerCard } from '@/components/home/product-tiles';
import { OfferCallout } from '@/components/offers/offer-callout';
import { Crumbs } from '@/components/store/page-head';
import { ProductReviews } from '@/components/reviews/product-reviews';
import { Stars } from '@/components/reviews/stars';
import { getProduct, getProductReviews, getRelatedProducts, getShopInfo } from '@/lib/catalog/data';
import { jsonLd, summariseDelivery, whatsappHref } from '@/lib/catalog/delivery';
import { percentOff } from '@/lib/catalog/home';
import type { ProductDetail, RatingSummary, ShopInfo } from '@/lib/catalog/types';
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
    <main className="wrap page">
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
    <div aria-busy="true">
      <Crumbs trail={[{ href: '/', label: 'Home' }]} current="Jersey" />
      <div className="pdp">
        <div className="gal">
          <div className="main-img" />
        </div>
        <div className="info">
          <p className="small">Loading jersey…</p>
        </div>
      </div>
    </div>
  );
}

/** "Dhaka from ৳70, Rest of Bangladesh from ৳130": the cheapest fee per area, from the settings. */
function deliveryLine(info: ShopInfo | null): string | null {
  if (!info) return null;
  const areas = summariseDelivery(info).map((d) => `${d.label} from ${formatTaka(d.fee)}`);
  if (areas.length === 0) return null;
  const free =
    info.freeDeliveryThreshold !== null
      ? ` Free over ${formatTaka(info.freeDeliveryThreshold)}.`
      : '';
  return `${areas.join(', ')}.${free}`;
}

async function ProductView({ params }: { params: PageProps<'/products/[slug]'>['params'] }) {
  const { slug } = await params;
  await connection();
  const [product, info, reviews] = await Promise.all([
    getProduct(slug),
    getShopInfo().catch(() => null),
    getProductReviews(slug).catch(() => null),
  ]);
  if (!product) notFound();

  const url = `${SITE_URL}/products/${product.slug}`;
  const whatsapp = whatsappHref(
    info?.whatsappNumber ?? null,
    `Hi ${info?.shopName ?? SHOP_NAME}, I have a question about ${product.name}: ${url}`,
  );
  const off = percentOff(product.price, product.originalPrice);
  const delivery = deliveryLine(info);
  const trail = [
    { href: '/', label: 'Home' },
    { href: `/shop?category=${product.category.slug}`, label: product.category.name },
    ...(product.team
      ? [{ href: `/shop?team=${product.team.slug}`, label: product.team.name }]
      : []),
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd(structuredData(product, url, reviews?.summary ?? null)),
        }}
      />
      <Crumbs trail={trail} current={product.name} />
      <div className="pdp">
        <ProductGallery product={product} saleTag={off > 0 ? `−${String(off)}%` : null} />
        <div className="info">
          <span className="lab" style={{ color: '#5A5C63' }}>
            {[product.league?.name, product.team?.name ?? product.category.name]
              .filter(Boolean)
              .join(' · ')}
          </span>
          <h1 className="disp">{product.name}</h1>
          {reviews && reviews.summary.count > 0 && reviews.summary.average !== null ? (
            <a href="#reviews" className="rv-link">
              <Stars value={reviews.summary.average} />
              <span>
                {reviews.summary.average.toFixed(1)} ·{' '}
                {reviews.summary.count === 1
                  ? '1 review'
                  : `${String(reviews.summary.count)} reviews`}
              </span>
            </a>
          ) : null}
          {product.offer ? <OfferCallout offer={product.offer} /> : null}
          <ProductBuy product={product} whatsapp={whatsapp}>
            <div className="notice info">
              <span style={{ fontSize: 20 }} aria-hidden="true">
                ৳
              </span>
              <div>
                <strong>Cash on Delivery.</strong>{' '}
                {delivery ?? 'Delivery fee is shown at checkout.'}{' '}
                <Link href="/policies/delivery" className="wa-inline" style={{ color: '#101114' }}>
                  Delivery details
                </Link>
              </div>
            </div>
            {whatsapp ? (
              <a
                href={whatsapp}
                className="wa-btn"
                style={{ height: 50 }}
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsAppIcon size={18} />
                Ask about this jersey on WhatsApp
              </a>
            ) : null}
            <ProductDetails
              items={[
                { title: 'Description', body: product.description },
                {
                  title: 'Delivery & returns',
                  body: 'Cash on Delivery across Bangladesh. We call to confirm before shipping. Returns follow our return policy.',
                  link: { href: '/policies/returns', label: 'Read the return policy' },
                },
              ]}
            />
          </ProductBuy>
        </div>
      </div>
      <ProductReviews
        productId={product.id}
        productName={product.name}
        slug={product.slug}
        initial={reviews}
      />
    </>
  );
}

/** Streams in after the product itself; a failure here never breaks the page. */
async function RelatedProducts({ params }: { params: PageProps<'/products/[slug]'>['params'] }) {
  const { slug } = await params;
  await connection();
  const [items, info] = await Promise.all([
    getRelatedProducts(slug).catch(() => []),
    getShopInfo().catch(() => null),
  ]);
  if (items.length === 0) return null;
  const whatsapp = whatsappHref(info?.whatsappNumber ?? null, 'Hi');
  return (
    <section aria-labelledby="rel-h" style={{ paddingTop: 'clamp(64px, 8vw, 110px)' }}>
      <div className="sh">
        <div>
          <span className="lab">You might also like</span>
          <h2 className="disp" id="rel-h">
            Related <em>kits</em>
          </h2>
        </div>
        <Link href="/shop" className="btn btn-o">
          View all
        </Link>
      </div>
      <div className="rel">
        {items.map((p) => (
          <BestSellerCard key={p.id} p={p} whatsapp={whatsapp} />
        ))}
      </div>
    </section>
  );
}

/** schema.org Product with an AggregateOffer across variants (prices in taka, currency BDT). */
function structuredData(product: ProductDetail, url: string, rating: RatingSummary | null) {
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
    // Only approved reviews from customers whose order was delivered (R2-5).
    ...(rating && rating.count > 0 && rating.average !== null
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: rating.average.toFixed(1),
            reviewCount: rating.count,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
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
