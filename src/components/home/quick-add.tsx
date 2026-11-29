'use client';

import Link from 'next/link';
import { useState } from 'react';

import type { ProductCard } from '@/lib/catalog/types';
import { useCart } from '@/lib/cart/use-cart';

import { useToast } from './toast';

/**
 * Size buttons that add straight to the cart (design: "tap a size to add"). Sold-out sizes stay
 * visible and crossed out. A size with several colours opens the product page instead.
 */
export function QuickAdd({ product }: { product: Pick<ProductCard, 'name' | 'slug' | 'sizes'> }) {
  const { add } = useCart();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  return (
    <div className="szr" role="group" aria-label={`Quick add ${product.name}: choose a size`}>
      {product.sizes.map((s) => {
        const out = s.stock === 'OUT_OF_STOCK';
        if (!out && s.variantId === null) {
          return (
            <Link
              key={s.size}
              href={`/products/${product.slug}`}
              className="szb"
              aria-label={`Size ${s.size}: choose a colour on the product page`}
            >
              {s.size}
            </Link>
          );
        }
        const variantId = s.variantId;
        return (
          <button
            key={s.size}
            type="button"
            className="szb"
            disabled={out || busy !== null}
            aria-label={
              out
                ? `Size ${s.size}, sold out`
                : `Add size ${s.size} to cart${s.stock === 'LOW_STOCK' ? ', only a few left' : ''}`
            }
            onClick={() => {
              if (!variantId) return;
              setBusy(s.size);
              void add(variantId, 1)
                .then((result) => {
                  toast(result.ok ? `${product.name} · ${s.size} added to cart` : result.message);
                })
                .finally(() => {
                  setBusy(null);
                });
            }}
          >
            {s.size}
          </button>
        );
      })}
    </div>
  );
}
