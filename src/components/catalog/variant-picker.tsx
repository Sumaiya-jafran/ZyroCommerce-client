'use client';

import Link from 'next/link';
import { useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import type { ProductDetail } from '@/lib/catalog/types';
import { useCart } from '@/lib/cart/use-cart';
import { cn } from '@/lib/utils';

import { Price } from './price';

type Variant = ProductDetail['variants'][number];

const STOCK_TEXT: Record<Variant['stockStatus'], string> = {
  IN_STOCK: 'In stock',
  LOW_STOCK: 'Only a few left',
  OUT_OF_STOCK: 'Sold out',
};

/**
 * Size (and colour, when a product has more than one) picker. Built on native radio inputs so
 * keyboard and screen-reader behaviour comes from the browser.
 */
export function VariantPicker({ product }: { product: ProductDetail }) {
  const colours = [...new Set(product.variants.map((v) => v.colour))];
  const firstAvailable = product.variants.find((v) => v.stockStatus !== 'OUT_OF_STOCK');
  const [colour, setColour] = useState(firstAvailable?.colour ?? colours[0] ?? '');
  const [variantId, setVariantId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const nameId = useId();
  const { add } = useCart();

  const forColour = product.variants.filter((v) => v.colour === colour);
  const selected = forColour.find((v) => v.id === variantId) ?? null;

  return (
    <div className="flex flex-col gap-5">
      <Price
        price={selected?.price ?? product.price}
        originalPrice={selected?.originalPrice ?? product.originalPrice}
        size="lg"
      />

      {colours.length > 1 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Colour: {colour}</legend>
          <div className="flex flex-wrap gap-2">
            {colours.map((c) => (
              <OptionChip
                key={c}
                name={`${nameId}-colour`}
                checked={c === colour}
                onChange={() => {
                  setColour(c);
                  setVariantId(null);
                  setFeedback(null);
                }}
              >
                {c}
              </OptionChip>
            ))}
          </div>
        </fieldset>
      ) : null}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Size</legend>
        <div className="flex flex-wrap gap-2">
          {forColour.map((v) => (
            <OptionChip
              key={v.id}
              name={`${nameId}-size`}
              checked={v.id === variantId}
              disabled={v.stockStatus === 'OUT_OF_STOCK'}
              onChange={() => {
                setVariantId(v.id);
                setFeedback(null);
              }}
            >
              {v.size}
              {v.stockStatus === 'OUT_OF_STOCK' ? (
                <span className="sr-only"> (sold out)</span>
              ) : null}
            </OptionChip>
          ))}
        </div>
        <p className="text-muted-foreground min-h-5 text-sm" aria-live="polite">
          {selected
            ? STOCK_TEXT[selected.stockStatus]
            : product.inStock
              ? 'Choose a size'
              : 'Sold out'}
        </p>
      </fieldset>

      <Button
        className="h-11"
        disabled={!product.inStock || adding || selected?.stockStatus === 'OUT_OF_STOCK'}
        onClick={() => {
          if (!selected) {
            setFeedback({ ok: false, text: 'Choose a size first.' });
            return;
          }
          setAdding(true);
          setFeedback(null);
          void add(selected.id, 1).then((result) => {
            setAdding(false);
            setFeedback(
              result.ok
                ? { ok: true, text: `Added ${product.name} (${selected.size}) to your cart.` }
                : { ok: false, text: result.message },
            );
          });
        }}
      >
        {!product.inStock ? 'Sold out' : adding ? 'Adding…' : 'Add to cart'}
      </Button>
      <div aria-live="polite" className="min-h-5 text-sm">
        {feedback ? (
          <p
            className={
              feedback.ok
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-700 dark:text-red-400'
            }
          >
            {feedback.text}{' '}
            {feedback.ok ? (
              <Link href="/cart" className="font-medium underline underline-offset-4">
                View cart
              </Link>
            ) : null}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function OptionChip({
  name,
  checked,
  disabled = false,
  onChange,
  children,
}: {
  name: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  children: React.ReactNode;
}) {
  return (
    <label
      className={cn(
        'has-[:focus-visible]:ring-ring/50 flex h-11 min-w-12 items-center justify-center rounded-md border px-3 text-sm font-medium has-[:focus-visible]:ring-[3px]',
        checked && 'bg-primary text-primary-foreground border-primary',
        disabled ? 'cursor-not-allowed line-through opacity-40' : 'cursor-pointer',
      )}
    >
      <input
        type="radio"
        name={name}
        className="sr-only"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
      />
      {children}
    </label>
  );
}
