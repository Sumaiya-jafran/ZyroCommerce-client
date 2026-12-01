'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { skipOptimiser } from '@/components/catalog/product-image';
import { WhatsAppIcon } from '@/components/home/icons';
import { useToast } from '@/components/home/toast';
import { swatchFor } from '@/lib/catalog/colours';
import { fallbackImage, STOCK_COLOUR } from '@/lib/catalog/home';
import { WishlistButton } from '@/components/wishlist/wishlist-button';
import type { ProductDetail } from '@/lib/catalog/types';
import { printText, type PrintRequest } from '@/lib/cart/types';
import { useCart } from '@/lib/cart/use-cart';
import { formatTaka } from '@/lib/money';
import { cn } from '@/lib/utils';

type Variant = ProductDetail['variants'][number];

const GREY = '#6B6D74';

/** What the stock line under the sizes says. Never a count (A-42). */
export function stockLine(variant: Variant | null): { text: string; colour: string } {
  if (!variant) return { text: 'Choose a size to see stock', colour: GREY };
  if (variant.stockStatus === 'OUT_OF_STOCK')
    return { text: 'Sold out in this size', colour: STOCK_COLOUR.OUT_OF_STOCK };
  if (variant.stockStatus === 'LOW_STOCK')
    return { text: `Only a few left in ${variant.size}`, colour: STOCK_COLOUR.LOW_STOCK };
  return { text: 'In stock, ships after phone confirmation', colour: STOCK_COLOUR.IN_STOCK };
}

/**
 * Colour, size, quantity and add to cart (design J-Product). Sold-out sizes stay visible and can
 * be chosen, which shows the WhatsApp restock link instead of the buy buttons. Prices shown are
 * the server's; the cart and checkout check them again.
 */
export function ProductBuy({
  product,
  whatsapp,
  children,
}: {
  product: ProductDetail;
  /** wa.me link with a message about this product, or null when the shop has no number. */
  whatsapp: string | null;
  /** Notices and details shown under the buy buttons (delivery, WhatsApp, accordions). */
  children?: React.ReactNode;
}) {
  const router = useRouter();
  const toast = useToast();
  const { add, cart } = useCart();
  const colours = [...new Set(product.variants.map((v) => v.colour))];
  const firstOpen = product.variants.find((v) => v.stockStatus !== 'OUT_OF_STOCK');
  const [colour, setColour] = useState(firstOpen?.colour ?? colours[0] ?? '');
  const [variantId, setVariantId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [state, setState] = useState<'idle' | 'adding' | 'added'>('idle');
  const [drawer, setDrawer] = useState(false);
  const [chart, setChart] = useState(false);
  const [print, setPrint] = useState<PrintChoice>({ on: false, name: '', number: '' });
  const printing = product.printing;

  const forColour = product.variants.filter((v) => v.colour === colour);
  const selected = forColour.find((v) => v.id === variantId) ?? null;
  const sizeOut = selected?.stockStatus === 'OUT_OF_STOCK';
  const unit = selected?.price ?? product.price;
  const was = selected?.originalPrice ?? product.originalPrice;
  const maxQty = cart?.limits.maxQtyPerVariant ?? 5;
  const printCheck = printing ? checkPrint(print, printing) : null;
  const printEach = printCheck?.print ? (printing?.price ?? 0) : 0;
  const stock = stockLine(selected);
  const soldOut = !product.inStock;

  const colourSoldOut = (c: string) =>
    product.variants.filter((v) => v.colour === c).every((v) => v.stockStatus === 'OUT_OF_STOCK');

  async function addToCart(): Promise<boolean> {
    if (!selected) {
      toast('Please choose a size first');
      document.getElementById('size-options')?.focus();
      return false;
    }
    if (sizeOut) {
      toast('That size is sold out. Ask on WhatsApp');
      return false;
    }
    if (printCheck?.error) {
      toast(printCheck.error);
      document.getElementById('print-name')?.focus();
      return false;
    }
    setState('adding');
    const chosen = printCheck?.print ?? null;
    const result = chosen ? await add(selected.id, qty, chosen) : await add(selected.id, qty);
    if (!result.ok) {
      setState('idle');
      toast(result.message);
      return false;
    }
    setState('added');
    return true;
  }

  // "Added ✓" turns back into the add button after a moment.
  useEffect(() => {
    if (state !== 'added') return;
    const t = setTimeout(() => {
      setState('idle');
    }, 2200);
    return () => {
      clearTimeout(t);
    };
  }, [state]);

  const addLabel =
    state === 'adding'
      ? 'Adding…'
      : state === 'added'
        ? 'Added ✓'
        : selected
          ? `Add to cart · ${formatTaka((unit + printEach) * qty)}`
          : 'Select a size';

  return (
    <>
      <div className="bigprice">
        <strong>{formatTaka(unit)}</strong>
        {was > unit ? (
          <>
            <s>{formatTaka(was)}</s>
            <span className="off-pill">Save {formatTaka(was - unit)}</span>
          </>
        ) : null}
      </div>

      {colours.length > 0 ? (
        <div>
          <div className="opt-h">
            <strong>Colour: {colour}</strong>
          </div>
          <div className="cols" role="radiogroup" aria-label="Colour">
            {colours.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={c === colour}
                className={cn('colb', c === colour && 'is-on')}
                style={{ '--c': swatchFor(c) } as React.CSSProperties}
                onClick={() => {
                  setColour(c);
                  setVariantId(null);
                  setQty(1);
                }}
              >
                <i aria-hidden="true" />
                {c}
                {colourSoldOut(c) ? ' (sold out)' : ''}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div>
        <div className="opt-h">
          <strong>Size{selected ? `: ${selected.size}` : ''}</strong>
          {product.sizeChart ? (
            <button
              type="button"
              className="linkbtn"
              onClick={() => {
                setChart(true);
              }}
            >
              Size chart
            </button>
          ) : null}
        </div>
        <div className="sizes6" role="radiogroup" aria-label="Size" id="size-options" tabIndex={-1}>
          {forColour.map((v) => {
            const out = v.stockStatus === 'OUT_OF_STOCK';
            return (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={v.id === variantId}
                aria-label={`${v.size}${out ? ', sold out' : v.stockStatus === 'LOW_STOCK' ? ', only a few left' : ''}`}
                className={cn(out && 'out', v.id === variantId && 'is-on')}
                onClick={() => {
                  setVariantId(v.id);
                  setQty(1);
                  setState('idle');
                }}
              >
                {v.size}
              </button>
            );
          })}
        </div>
        <p
          className="st"
          style={{ '--sc': stock.colour, margin: '12px 0 0' } as React.CSSProperties}
          aria-live="polite"
        >
          <i />
          {soldOut && !selected ? 'Sold out in every size' : stock.text}
        </p>
      </div>

      {printing && !sizeOut && !soldOut ? (
        <PrintPicker
          printing={printing}
          colour={colour}
          value={print}
          error={printCheck?.error ?? null}
          onChange={(change) => {
            setPrint((p) => ({ ...p, ...change }));
            setState('idle');
          }}
        />
      ) : null}

      {sizeOut || (soldOut && !selected) ? (
        <div className="notice wa">
          <WhatsAppIcon size={18} />
          <div>
            <strong>
              {selected ? `Size ${selected.size} is sold out.` : 'This jersey is sold out.'}
            </strong>{' '}
            Ask us on WhatsApp and we’ll tell you when it’s back.{' '}
            {whatsapp ? (
              <a
                href={`${whatsapp.split('?')[0] ?? whatsapp}?text=${encodeURIComponent(
                  `Hi, will ${product.name}${selected ? ` in size ${selected.size}` : ''} be back in stock?`,
                )}`}
                className="wa-inline"
                target="_blank"
                rel="noopener noreferrer"
              >
                Ask about a restock →
              </a>
            ) : null}
          </div>
        </div>
      ) : (
        <>
          <div className="buyrow">
            <div className="qty" role="group" aria-label="Quantity">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={qty <= 1}
                onClick={() => {
                  setQty((q) => Math.max(1, q - 1));
                }}
              >
                −
              </button>
              <output aria-live="polite">{qty}</output>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={qty >= maxQty}
                onClick={() => {
                  setQty((q) => Math.min(maxQty, q + 1));
                }}
              >
                +
              </button>
            </div>
            <button
              type="button"
              className={cn('btn', state === 'added' && 'done')}
              disabled={state === 'adding'}
              onClick={() => {
                void addToCart().then((ok) => {
                  if (ok) setDrawer(true);
                });
              }}
            >
              {state === 'adding' ? <span className="spin" aria-hidden="true" /> : null}
              {addLabel}
            </button>
          </div>
          <button
            type="button"
            className="btn btn-o"
            style={{ justifyContent: 'center' }}
            disabled={state === 'adding'}
            onClick={() => {
              void addToCart().then((ok) => {
                if (ok) router.push('/checkout');
              });
            }}
          >
            Buy now, pay on delivery
          </button>
        </>
      )}

      <WishlistButton productId={product.id} productName={product.name} variant="inline" />

      {children}

      {!sizeOut && !soldOut ? (
        <div className="sticky-buy">
          <strong>{formatTaka(unit)}</strong>
          <button
            type="button"
            className="btn"
            disabled={state === 'adding'}
            onClick={() => {
              void addToCart().then((ok) => {
                if (ok) setDrawer(true);
              });
            }}
          >
            {selected ? addLabel : 'Choose a size'}
          </button>
        </div>
      ) : null}

      {chart && product.sizeChart ? (
        <SizeChartModal
          chart={product.sizeChart}
          highlight={selected?.size ?? null}
          onClose={() => {
            setChart(false);
          }}
        />
      ) : null}

      {drawer && selected ? (
        <AddedDrawer
          product={product}
          variant={selected}
          qty={qty}
          print={printCheck?.print ?? null}
          printEach={printEach}
          onClose={() => {
            setDrawer(false);
          }}
        />
      ) : null}
    </>
  );
}

/** Closes on Escape and moves focus into the dialog; focus returns to where it was on close. */
function useDialog(onClose: () => void) {
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      before?.focus();
    };
  }, [onClose]);
}

function CloseButton({ label, onClose }: { label: string; onClose: () => void }) {
  return (
    <button
      type="button"
      className="xbtn"
      aria-label={label}
      onClick={onClose}
      // The dialog's first control; focusing it lets keyboard users close straight away.
      autoFocus
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        aria-hidden="true"
      >
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );
}

function SizeChartModal({
  chart,
  highlight,
  onClose,
}: {
  chart: NonNullable<ProductDetail['sizeChart']>;
  highlight: string | null;
  onClose: () => void;
}) {
  useDialog(onClose);
  const columns = [...new Set(chart.rows.flatMap((row) => Object.keys(row)))];
  const sizeKey = columns.find((c) => c.toLowerCase() === 'size') ?? columns[0];
  return (
    <div className="modal-bg" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="size-chart-h"
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <div className="modal-h">
          <h2 className="disp" id="size-chart-h">
            Size chart
          </h2>
          <CloseButton label="Close size chart" onClose={onClose} />
        </div>
        <p className="small" style={{ margin: 0 }}>
          {chart.name}. Garment measured flat, in {chart.unit}.
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table className="tbl">
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c} scope="col" style={{ textTransform: 'capitalize' }}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {chart.rows.map((row, i) => (
                <tr
                  key={i}
                  className={cn(
                    highlight !== null && sizeKey && row[sizeKey] === highlight && 'hl',
                  )}
                >
                  {columns.map((c) => (
                    <td key={c}>{row[c] ?? '–'}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small" style={{ margin: 0 }}>
          Between sizes? Lay a jersey you own flat and compare the chest width.
        </p>
      </div>
    </div>
  );
}

/** "Added to cart" side panel: the line just added, progress to free delivery, next steps. */
function AddedDrawer({
  product,
  variant,
  qty,
  print,
  printEach,
  onClose,
}: {
  product: ProductDetail;
  variant: Variant;
  qty: number;
  print: PrintRequest | null;
  printEach: number;
  onClose: () => void;
}) {
  useDialog(onClose);
  const { cart } = useCart();
  const image = product.images[0] ?? {
    url: fallbackImage(product.slug),
    altText: product.name,
    width: 1000,
    height: 1120,
  };
  return (
    <>
      <div className="modal-bg" style={{ display: 'block', padding: 0 }} onClick={onClose} />
      <aside className="mini" role="dialog" aria-modal="true" aria-label="Added to cart">
        <div className="mini-h">
          <strong className="disp" style={{ fontSize: 28 }}>
            Added to cart
          </strong>
          <CloseButton label="Close" onClose={onClose} />
        </div>
        <div className="mini-b">
          <div className="mini-item">
            <Image
              src={image.url}
              alt=""
              width={image.width}
              height={image.height}
              sizes="80px"
              unoptimized={skipOptimiser(image.url)}
            />
            <div>
              <strong>{product.name}</strong>
              <p className="small" style={{ margin: '4px 0 0' }}>
                Size {variant.size} · {variant.colour} · Qty {qty}
                {print
                  ? ` · Printed ${printText({ name: print.name ?? null, number: print.number ?? null })}`
                  : ''}
              </p>
              <strong>{formatTaka((variant.price + printEach) * qty)}</strong>
            </div>
          </div>
          {cart ? (
            <FreeDeliveryBar
              subtotal={cart.subtotal - cart.discountTotal}
              threshold={cart.freeDeliveryThreshold}
            />
          ) : null}
        </div>
        <div className="mini-f">
          <Link href="/checkout" className="btn">
            Checkout as guest
          </Link>
          <Link href="/cart" className="btn btn-o">
            View cart ({cart?.itemCount ?? qty})
          </Link>
          <button type="button" className="linkbtn" onClick={onClose}>
            Continue shopping
          </button>
        </div>
      </aside>
    </>
  );
}

/** Progress towards free delivery; nothing when the shop has no free-delivery threshold. */
export function FreeDeliveryBar({
  subtotal,
  threshold,
}: {
  subtotal: number;
  threshold: number | null;
}) {
  if (threshold === null || threshold <= 0) return null;
  const free = subtotal >= threshold;
  const pct = Math.min(100, Math.round((subtotal / threshold) * 100));
  return (
    <div className="freebar">
      <span>
        {free
          ? 'Free delivery unlocked'
          : `Add ${formatTaka(threshold - subtotal)} more for free delivery`}
      </span>
      <b aria-hidden="true">
        <i style={{ width: `${String(pct)}%` }} />
      </b>
    </div>
  );
}

type Printing = NonNullable<ProductDetail['printing']>;

/** What the shopper has typed for printing (R2-3). */
export interface PrintChoice {
  on: boolean;
  name: string;
  number: string;
}

/**
 * Checks the shopper's print the way the server will, so mistakes show while typing. The server
 * checks again and has the last word.
 */
export function checkPrint(
  choice: PrintChoice,
  printing: Printing,
): { print: PrintRequest | null; error: string | null } {
  if (!choice.on) return { print: null, error: null };
  const name = choice.name.trim().replace(/\s+/g, ' ').toUpperCase();
  const number = choice.number.trim();
  if (name === '' && number === '') {
    return { print: null, error: 'Type a name, a number or both, or untick printing.' };
  }
  if (name !== '' && (!/^[A-Z .'-]+$/.test(name) || !/[A-Z]/.test(name))) {
    return { print: null, error: 'Use English letters for the name.' };
  }
  if (name.length > printing.nameMaxLength) {
    return {
      print: null,
      error: `The name can be at most ${String(printing.nameMaxLength)} characters.`,
    };
  }
  if (number !== '' && (!/^\d{1,2}$/.test(number) || Number(number) > printing.numberMax)) {
    return { print: null, error: `Choose a number from 0 to ${String(printing.numberMax)}.` };
  }
  return {
    print: { name: name === '' ? null : name, number: number === '' ? null : Number(number) },
    error: null,
  };
}

/** Name and number printing on the product page, with a live preview of the shirt back. */
function PrintPicker({
  printing,
  colour,
  value,
  error,
  onChange,
}: {
  printing: Printing;
  colour: string;
  value: PrintChoice;
  error: string | null;
  onChange: (change: Partial<PrintChoice>) => void;
}) {
  const shownName = value.name.trim().replace(/\s+/g, ' ').toUpperCase();
  return (
    <div className="printpick">
      <label className="print-toggle">
        <input
          type="checkbox"
          checked={value.on}
          onChange={(e) => {
            onChange({ on: e.target.checked });
          }}
        />
        <span>
          <strong>Add a name &amp; number</strong>
          <small>+{formatTaka(printing.price)} per jersey · printed before we ship</small>
        </span>
      </label>
      {value.on ? (
        <div className="print-body">
          <div className="print-fields">
            <label htmlFor="print-name">
              Name <small>(up to {printing.nameMaxLength} characters)</small>
            </label>
            <input
              id="print-name"
              className="inp-s print-inp"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={printing.nameMaxLength}
              placeholder="YOUR NAME"
              value={value.name}
              aria-invalid={error !== null}
              aria-describedby={error ? 'print-error' : undefined}
              onChange={(e) => {
                onChange({ name: e.target.value });
              }}
            />
            <label htmlFor="print-number">
              Number <small>(0 to {printing.numberMax})</small>
            </label>
            <input
              id="print-number"
              className="inp-s print-inp"
              inputMode="numeric"
              autoComplete="off"
              maxLength={2}
              placeholder="10"
              value={value.number}
              aria-invalid={error !== null}
              aria-describedby={error ? 'print-error' : undefined}
              onChange={(e) => {
                onChange({ number: e.target.value.replace(/\D/g, '') });
              }}
            />
            {error ? (
              <p className="print-err" id="print-error" role="alert">
                {error}
              </p>
            ) : (
              <p className="small" style={{ margin: 0 }}>
                Printed jerseys can only be returned if they are faulty.
              </p>
            )}
          </div>
          <div
            className="print-prev"
            aria-hidden="true"
            style={{ '--c': swatchFor(colour) } as React.CSSProperties}
          >
            <span className="pp-name">{shownName || 'NAME'}</span>
            <span className="pp-num">{value.number.trim() || '00'}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
