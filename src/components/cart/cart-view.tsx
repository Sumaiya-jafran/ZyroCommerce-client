'use client';

import Link from 'next/link';
import { useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Price } from '@/components/catalog/price';
import { ProductImage } from '@/components/catalog/product-image';
import { Button } from '@/components/ui/button';
import { GENERIC_ERROR } from '@/lib/auth/messages';
import { LINE_ISSUE_TEXT, type CartLine } from '@/lib/cart/types';
import { useCart } from '@/lib/cart/use-cart';
import { formatTaka } from '@/lib/money';
import { offerHowTo, offerLabel } from '@/lib/offers';

import { CouponBox } from './coupon-box';

export function CartView() {
  const { cart, status, setQty, remove } = useCart();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  if (status === 'error') return <FormMessage tone="error">{GENERIC_ERROR}</FormMessage>;
  if (!cart) return <p className="text-muted-foreground text-sm">Loading your cart…</p>;
  if (cart.lines.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-muted-foreground">Your cart is empty.</p>
        <Button asChild>
          <Link href="/shop">Shop jerseys</Link>
        </Button>
      </div>
    );
  }

  const run = (variantId: string, action: () => Promise<{ ok: boolean; message?: string }>) => {
    setBusy(variantId);
    setError(null);
    void action().then((result) => {
      setBusy(null);
      if (!result.ok) setError(result.message ?? GENERIC_ERROR);
    });
  };

  const overLimit = cart.itemCount > cart.limits.maxItemsPerOrder;

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_18rem]">
      <section aria-label="Items">
        {error ? (
          <div className="mb-4">
            <FormMessage tone="error">{error}</FormMessage>
          </div>
        ) : null}
        <ul className="divide-y border-y">
          {cart.lines.map((line) => (
            <Line
              key={line.variantId}
              line={line}
              max={cart.limits.maxQtyPerVariant}
              busy={busy === line.variantId}
              onQty={(qty) => {
                run(line.variantId, () => setQty(line.variantId, qty));
              }}
              onRemove={() => {
                run(line.variantId, () => remove(line.variantId));
              }}
            />
          ))}
        </ul>
      </section>

      <aside aria-label="Order summary" className="flex h-fit flex-col gap-3 rounded-lg border p-4">
        <div className="flex justify-between text-sm">
          <span>Items ({cart.itemCount})</span>
          <span className="font-medium">{formatTaka(cart.subtotal)}</span>
        </div>
        {cart.offers.map((offer) => (
          <div key={offer.offerId} className="flex justify-between gap-3 text-sm">
            <Link
              href={`/offers/${offer.slug}`}
              className="text-emerald-800 hover:underline dark:text-emerald-300"
            >
              {offer.title}
            </Link>
            <span className="font-medium text-emerald-800 dark:text-emerald-300">
              −{formatTaka(offer.discount)}
            </span>
          </div>
        ))}
        <CouponBox className="border-t pt-3" />
        {cart.discountTotal > 0 ? (
          <div className="flex justify-between border-t pt-3 text-sm">
            <span>After discounts</span>
            <span className="font-semibold">{formatTaka(cart.subtotal - cart.discountTotal)}</span>
          </div>
        ) : null}
        <p className="text-muted-foreground text-sm">
          Delivery is added at checkout, based on your district.
        </p>
        {cart.freeDeliveryThreshold !== null ? (
          <p className="text-muted-foreground text-sm">
            Free delivery on orders of {formatTaka(cart.freeDeliveryThreshold)} or more.
          </p>
        ) : null}
        {overLimit ? (
          <FormMessage tone="error">
            An order can have at most {cart.limits.maxItemsPerOrder} items.
          </FormMessage>
        ) : null}
        {cart.canCheckout ? (
          <Button asChild className="h-11">
            <Link href="/checkout">Checkout</Link>
          </Button>
        ) : (
          <Button className="h-11" disabled>
            Checkout
          </Button>
        )}
        <p className="text-muted-foreground text-xs">Pay with cash when your order is delivered.</p>
      </aside>
    </div>
  );
}

function Line({
  line,
  max,
  busy,
  onQty,
  onRemove,
}: {
  line: CartLine;
  max: number;
  busy: boolean;
  onQty: (qty: number) => void;
  onRemove: () => void;
}) {
  const options = Array.from({ length: Math.max(max, line.qty) }, (_, i) => i + 1);
  return (
    <li className="flex gap-4 py-4" aria-busy={busy}>
      <Link href={`/products/${line.productSlug}`} className="w-20 shrink-0 sm:w-24">
        <ProductImage
          image={line.image ? { ...line.image, width: 800, height: 800 } : null}
          sizes="96px"
          className="rounded-md"
        />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Link href={`/products/${line.productSlug}`} className="font-medium hover:underline">
          {line.productName}
        </Link>
        <p className="text-muted-foreground text-sm">
          Size {line.size} · {line.colour}
        </p>
        <Price price={line.unitPrice} originalPrice={line.originalUnitPrice} className="text-sm" />
        {line.offer && !line.issue ? (
          <p className="text-sm">
            <Link
              href={`/offers/${line.offer.slug}`}
              className="rounded bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-900 hover:underline dark:bg-emerald-950 dark:text-emerald-200"
            >
              {offerLabel(line.offer)}
            </Link>{' '}
            <span className="text-muted-foreground">
              {line.discount > 0 ? `You save ${formatTaka(line.discount)}` : offerHowTo(line.offer)}
            </span>
          </p>
        ) : null}
        {line.issue ? (
          <p className="text-sm text-red-700 dark:text-red-400">{LINE_ISSUE_TEXT[line.issue]}</p>
        ) : line.stockStatus === 'LOW_STOCK' ? (
          <p className="text-muted-foreground text-sm">Only a few left</p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Qty</span>
            <select
              className="border-input h-10 rounded-md border bg-transparent px-2"
              value={line.qty}
              disabled={busy || line.issue === 'UNAVAILABLE' || line.issue === 'OUT_OF_STOCK'}
              onChange={(e) => {
                onQty(Number(e.target.value));
              }}
            >
              {options.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <Button variant="ghost" size="sm" disabled={busy} onClick={onRemove}>
            Remove<span className="sr-only"> {line.productName}</span>
          </Button>
        </div>
      </div>
      <p className="flex shrink-0 flex-col items-end text-sm font-medium">
        {line.discount > 0 ? (
          <span className="text-muted-foreground text-xs font-normal line-through">
            {formatTaka(line.lineTotal + line.discount)}
          </span>
        ) : null}
        {formatTaka(line.lineTotal)}
      </p>
    </li>
  );
}
