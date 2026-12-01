'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';

import { FreeDeliveryBar } from '@/components/catalog/product-buy';
import { skipOptimiser } from '@/components/catalog/product-image';
import { ArrowIcon } from '@/components/home/icons';
import { PageHead } from '@/components/store/page-head';
import { GENERIC_ERROR } from '@/lib/auth/messages';
import { useCustomerSession } from '@/lib/auth/use-customer-session';
import { fallbackImage } from '@/lib/catalog/home';
import { LINE_ISSUE_TEXT, printText, type CartLine } from '@/lib/cart/types';
import { useCart } from '@/lib/cart/use-cart';
import { formatTaka } from '@/lib/money';
import { offerHowTo, offerLabel } from '@/lib/offers';

import { CouponBox } from './coupon-box';
import { PrintTag } from './print-tag';

const items = (n: number) => (n === 1 ? '1 item' : `${String(n)} items`);

/**
 * The cart page (design J-Cart). The API holds the cart and prices every line; this page shows
 * what it says. The delivery fee is an estimate from the cheapest rule: checkout charges the
 * exact fee for the shopper's district.
 */
export function CartView({ minDeliveryFee }: { minDeliveryFee?: number | null }) {
  const { cart, status, setQty, remove, add } = useCart();
  const session = useCustomerSession();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [undo, setUndo] = useState<CartLine | null>(null);

  const count = cart?.itemCount ?? 0;
  const head = (
    <PageHead
      title="Your cart"
      sub={cart && cart.lines.length > 0 ? `${items(count)} · prices re-checked at checkout` : null}
      action={
        <Link href="/shop" className="linkbtn" style={{ color: '#101114' }}>
          Continue shopping
        </Link>
      }
    />
  );

  if (status === 'error') {
    return (
      <>
        {head}
        <div className="notice warn" role="alert">
          <div>{GENERIC_ERROR}</div>
        </div>
      </>
    );
  }
  if (!cart) {
    return (
      <>
        {head}
        <p className="small" aria-busy="true">
          Loading your cart…
        </p>
      </>
    );
  }

  const run = (lineId: string, action: () => Promise<{ ok: boolean; message?: string }>) => {
    setBusy(lineId);
    setError(null);
    void action().then((result) => {
      setBusy(null);
      if (!result.ok) setError(result.message ?? GENERIC_ERROR);
    });
  };

  const restore = () => {
    if (!undo) return;
    const line = undo;
    setUndo(null);
    const print = line.print;
    run(line.lineId, () =>
      print ? add(line.variantId, line.qty, print) : add(line.variantId, line.qty),
    );
  };

  if (cart.lines.length === 0) {
    return (
      <>
        {head}
        {undo ? <UndoNotice line={undo} onUndo={restore} /> : null}
        <div className="empty">
          <span className="big" aria-hidden="true">
            0
          </span>
          <h2 className="disp" style={{ margin: 0, fontSize: 44 }}>
            Your cart is empty.
          </h2>
          <p style={{ margin: 0, color: '#5A5C63' }}>
            Find your team and pick a size. It only takes a minute.
          </p>
          <Link href="/shop" className="btn">
            Shop jerseys
          </Link>
        </div>
      </>
    );
  }

  const afterDiscounts = cart.subtotal - cart.discountTotal;
  const free = cart.freeDeliveryThreshold !== null && afterDiscounts >= cart.freeDeliveryThreshold;
  const fee = free ? 0 : (minDeliveryFee ?? null);
  const problems = cart.lines.filter((l) => l.issue !== null);
  const overLimit = cart.itemCount > cart.limits.maxItemsPerOrder;
  const signedIn = session.status === 'signedIn';

  return (
    <>
      {head}
      <div className="cartg">
        <div>
          {problems.length > 0 ? (
            <div className="notice warn" role="status">
              <strong aria-hidden="true">!</strong>
              <div>
                <strong>Some items need a change.</strong> Stock or availability changed since you
                added {problems.length === 1 ? 'one item' : 'some items'}; see the note on{' '}
                {problems.length === 1 ? 'it' : 'each'} below. Prices and stock are checked again at
                checkout.
              </div>
            </div>
          ) : null}
          {error ? (
            <div className="notice warn" role="alert" style={{ marginTop: 12 }}>
              <div>{error}</div>
            </div>
          ) : null}
          <div className="lines">
            {cart.lines.map((line) => (
              <Line
                key={line.lineId}
                line={line}
                max={cart.limits.maxQtyPerVariant}
                busy={busy === line.lineId}
                onQty={(qty) => {
                  run(line.lineId, () => setQty(line.lineId, qty));
                }}
                onRemove={() => {
                  setUndo(line);
                  run(line.lineId, () => remove(line.lineId));
                }}
              />
            ))}
          </div>
          {undo ? <UndoNotice line={undo} onUndo={restore} /> : null}
        </div>

        <aside className="card sum" aria-label="Order summary">
          <h2 className="disp">Summary</h2>
          <div className="srow">
            <span>Subtotal ({items(cart.itemCount)})</span>
            <strong>{formatTaka(cart.subtotal)}</strong>
          </div>
          {cart.offers.map((offer) => (
            <div key={offer.offerId} className="srow">
              <span>
                <Link href={`/offers/${offer.slug}`} className="save">
                  {offer.title}
                </Link>
              </span>
              <strong className="save">−{formatTaka(offer.discount)}</strong>
            </div>
          ))}
          <CouponBox />
          <div className="srow">
            <span>Delivery</span>
            <strong>
              {free ? 'Free' : fee !== null ? `From ${formatTaka(fee)}` : 'At checkout'}
            </strong>
          </div>
          <FreeDeliveryBar subtotal={afterDiscounts} threshold={cart.freeDeliveryThreshold} />
          <div className="srow tot">
            <span>Estimated total</span>
            <strong>{formatTaka(afterDiscounts + (fee ?? 0))}</strong>
          </div>
          {overLimit ? (
            <div className="notice warn" role="alert">
              <div>An order can have at most {cart.limits.maxItemsPerOrder} items.</div>
            </div>
          ) : null}
          {cart.canCheckout && !overLimit ? (
            <Link href="/checkout" className="btn">
              {signedIn ? 'Checkout' : 'Checkout as guest'}
              <ArrowIcon />
            </Link>
          ) : (
            <button type="button" className="btn" disabled>
              {signedIn ? 'Checkout' : 'Checkout as guest'}
            </button>
          )}
          {signedIn ? null : (
            <Link href="/login?returnTo=%2Fcheckout" className="btn btn-o">
              Log in for faster checkout
            </Link>
          )}
          <div className="cod">
            <span aria-hidden="true">৳</span>Pay cash when your parcel arrives. Online payment is
            coming later.
          </div>
          <p className="small" style={{ margin: 0 }}>
            Delivery fee depends on your district and is confirmed at checkout.
          </p>
        </aside>
      </div>
    </>
  );
}

function UndoNotice({ line, onUndo }: { line: CartLine; onUndo: () => void }) {
  return (
    <div className="notice info" style={{ marginTop: 16, alignItems: 'center' }} role="status">
      <div style={{ flex: 1 }}>
        Removed {line.productName}
        {line.print ? ` printed ${printText(line.print)}` : ''}.
      </div>
      <button type="button" className="linkbtn" onClick={onUndo}>
        Undo
      </button>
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
  const blocked =
    line.issue === 'UNAVAILABLE' ||
    line.issue === 'OUT_OF_STOCK' ||
    line.issue === 'PRINT_UNAVAILABLE';
  const image = line.image?.url ?? fallbackImage(line.productSlug);
  const onSale = line.originalUnitPrice > line.unitPrice;
  return (
    <article className="line" aria-busy={busy}>
      <Link href={`/products/${line.productSlug}`} tabIndex={-1} aria-hidden="true">
        <Image
          src={image}
          alt=""
          width={1000}
          height={1120}
          sizes="120px"
          unoptimized={skipOptimiser(image)}
        />
      </Link>
      <div>
        <h3>
          <Link
            href={`/products/${line.productSlug}`}
            style={{ color: 'inherit', textDecoration: 'none' }}
          >
            {line.productName}
          </Link>
        </h3>
        <span className="vr">
          Size {line.size} · {line.colour} · {formatTaka(line.unitPrice)} each
        </span>
        {line.print ? <PrintTag print={line.print} each={line.printUnitPrice} /> : null}
        {line.offer && !line.issue ? (
          <p className="small" style={{ margin: '6px 0 0' }}>
            <Link
              href={`/offers/${line.offer.slug}`}
              className="offer-tag"
              style={{ position: 'static' }}
            >
              {offerLabel(line.offer)}
            </Link>{' '}
            {line.discount > 0 ? `You save ${formatTaka(line.discount)}` : offerHowTo(line.offer)}
          </p>
        ) : null}
        {line.issue ? (
          <p className="st" style={{ '--sc': '#B3261E', margin: '6px 0 0' } as React.CSSProperties}>
            <i />
            {LINE_ISSUE_TEXT[line.issue]}
          </p>
        ) : line.stockStatus === 'LOW_STOCK' ? (
          <p className="st" style={{ '--sc': '#B54708', margin: '6px 0 0' } as React.CSSProperties}>
            <i />
            Only a few left in {line.size}
          </p>
        ) : null}
        <div className="acts">
          <div className="qty" role="group" aria-label={`Quantity for ${line.productName}`}>
            <button
              type="button"
              aria-label="Decrease"
              disabled={busy || blocked || line.qty <= 1}
              onClick={() => {
                onQty(line.qty - 1);
              }}
            >
              −
            </button>
            <output>{line.qty}</output>
            <button
              type="button"
              aria-label="Increase"
              disabled={busy || blocked || line.qty >= max || line.issue === 'NOT_ENOUGH_STOCK'}
              onClick={() => {
                onQty(line.qty + 1);
              }}
            >
              +
            </button>
          </div>
          <button
            type="button"
            className="linkbtn"
            disabled={busy}
            onClick={onRemove}
            aria-label={`Remove ${line.productName}`}
          >
            Remove
          </button>
        </div>
      </div>
      <div className="lt">
        {line.discount > 0 ? (
          <s className="small">{formatTaka(line.lineTotal + line.discount)}</s>
        ) : null}
        <strong>{formatTaka(line.lineTotal)}</strong>
        {onSale ? <small>Sale price</small> : null}
      </div>
    </article>
  );
}
