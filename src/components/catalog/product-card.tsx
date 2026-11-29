import Link from 'next/link';

import type { ProductCard as Card } from '@/lib/catalog/types';
import { offerLabel } from '@/lib/offers';

import { Price } from './price';
import { ProductImage } from './product-image';

export function ProductCard({ product, priority = false }: { product: Card; priority?: boolean }) {
  return (
    <li className="group relative flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-lg">
        <ProductImage
          image={product.image}
          priority={priority}
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
          className={
            product.inStock ? 'transition-transform group-hover:scale-[1.02]' : 'opacity-60'
          }
        />
        <div className="absolute top-2 left-2 flex gap-1">
          {!product.inStock ? (
            <span className="rounded bg-neutral-900 px-2 py-0.5 text-xs font-medium text-white">
              Sold out
            </span>
          ) : product.offer ? (
            <span className="rounded bg-emerald-800 px-2 py-0.5 text-xs font-medium text-white">
              {offerLabel(product.offer)}
            </span>
          ) : product.onSale ? (
            <span className="rounded bg-red-700 px-2 py-0.5 text-xs font-medium text-white">
              Sale
            </span>
          ) : null}
        </div>
      </div>
      <div className="flex flex-col gap-1">
        {product.team ? <p className="text-muted-foreground text-xs">{product.team.name}</p> : null}
        <h3 className="text-sm leading-snug font-medium">
          <Link
            href={`/products/${product.slug}`}
            className="after:absolute after:inset-0 focus-visible:outline-none"
          >
            {product.name}
          </Link>
        </h3>
        <Price price={product.price} originalPrice={product.originalPrice} />
      </div>
    </li>
  );
}

export function ProductGrid({
  products,
  priorityCount = 0,
}: {
  products: Card[];
  priorityCount?: number;
}) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
      {products.map((product, index) => (
        <ProductCard key={product.id} product={product} priority={index < priorityCount} />
      ))}
    </ul>
  );
}
