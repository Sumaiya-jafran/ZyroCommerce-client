'use client';

import { useReducedMotion } from 'framer-motion';
import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { skipOptimiser } from '@/components/catalog/product-image';
import { WhatsAppIcon } from '@/components/home/icons';
import { useToast } from '@/components/home/toast';
import { useCustomerSession } from '@/lib/auth/use-customer-session';
import { fallbackImage } from '@/lib/catalog/home';
import type { OrderView } from '@/lib/cart/types';
import { formatTaka } from '@/lib/money';

import { OrderTimeline } from './order-timeline';
import { maskPhone, useOrderLookup } from './use-order-lookup';

const CONFETTI_COLOURS = ['#E6F46A', '#FF6B3D', '#0F3D2E', '#7FD3FF', '#FF9EC4'];

/**
 * "Order confirmed" (design J-Confirm). Opened straight after checkout with the order's secret
 * link in the URL fragment; a reload in the same tab still works. Anyone else is sent to tracking.
 */
export function OrderConfirmed() {
  const { state, whatsappFor } = useOrderLookup();

  if (state.status === 'checking' || state.status === 'loading') {
    return (
      <p className="small" aria-busy="true" style={{ paddingBlock: 40 }}>
        Loading your order…
      </p>
    );
  }
  if (state.status === 'form') {
    return (
      <div className="empty" style={{ marginTop: 24 }}>
        <h1 className="disp" style={{ margin: 0, fontSize: 44 }}>
          Find your order
        </h1>
        <p style={{ margin: 0, color: '#5A5C63' }}>
          This page shows an order right after it is placed. To see an order later, use its order
          number and your phone number.
        </p>
        <Link href="/orders/track" className="btn">
          Track an order
        </Link>
      </div>
    );
  }
  return (
    <Confirmed
      order={state.order}
      whatsapp={whatsappFor(`Hi, I have a question about my order ${state.order.orderNumber}.`)}
    />
  );
}

function Confirmed({ order, whatsapp }: { order: OrderView; whatsapp: string | null }) {
  const toast = useToast();
  const session = useCustomerSession();
  const reduce = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const firstName = order.customer.name.trim().split(/\s+/)[0] ?? '';
  const offerSavings = order.discountTotal - (order.coupon?.discount ?? 0);

  // A short burst of confetti, once, unless the shopper prefers less motion.
  const confetti = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        const angle = (i / 28) * Math.PI * 2;
        const dist = 180 + ((i * 37) % 160);
        return {
          '--x': `${String(Math.round(Math.cos(angle) * dist))}px`,
          '--y': `${String(Math.round(Math.sin(angle) * dist))}px`,
          '--r': `${String((i * 47) % 360)}deg`,
          '--c': CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
          animationDelay: `${String((i % 5) * 0.03)}s`,
        } as React.CSSProperties;
      }),
    [],
  );

  const copy = () => {
    void navigator.clipboard
      .writeText(order.orderNumber)
      .then(() => {
        setCopied(true);
        toast('Order number copied');
      })
      .catch(() => {
        toast('Could not copy. Please note the number down.');
      });
  };

  return (
    <>
      {reduce
        ? null
        : confetti.map((style, i) => (
            <span key={i} className="confetti2" style={style} aria-hidden="true" />
          ))}
      <div className="conf">
        <div className="conf-main">
          <span className="okmark" aria-hidden="true">
            <svg
              width="44"
              height="44"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#E6F46A"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
          <h1 className="disp">
            {firstName ? `Thanks, ${firstName}. Your order is in.` : 'Thanks. Your order is in.'}
          </h1>
          <p style={{ margin: 0, fontSize: 18, color: '#5A5C63', lineHeight: 1.55 }}>
            We’ll call{' '}
            <strong style={{ color: '#101114' }}>{maskPhone(order.customer.phone)}</strong> to
            confirm before we ship. Pay {formatTaka(order.total)} in cash when your parcel arrives.
          </p>
          <div className="onum">
            <span className="lab">Order number</span>
            <strong>{order.orderNumber}</strong>
            <button type="button" className="btn btn-o" style={{ height: 44 }} onClick={copy}>
              {copied ? 'Copied ✓' : 'Copy'}
            </button>
          </div>
          <section className="card" style={{ padding: 24 }} aria-labelledby="st-h">
            <h2 className="disp" id="st-h" style={{ margin: '0 0 16px', fontSize: 30 }}>
              Order status
            </h2>
            <OrderTimeline order={order} />
          </section>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link href="/orders/track" className="btn">
              Track this order
            </Link>
            <Link href="/shop" className="btn btn-o">
              Continue shopping
            </Link>
          </div>
          {whatsapp ? (
            <a
              href={whatsapp}
              className="wa-btn"
              style={{ height: 52, maxWidth: 440 }}
              target="_blank"
              rel="noopener noreferrer"
            >
              <WhatsAppIcon size={18} />
              Message us about {order.orderNumber} on WhatsApp
            </a>
          ) : null}
        </div>

        <aside className="conf-side">
          <div className="card sum" style={{ position: 'static' }}>
            <h2 className="disp">Order summary</h2>
            {order.items.map((item, index) => {
              const image = item.imageUrl ?? fallbackImage(item.productSlug);
              return (
                <div key={`${item.sku}-${String(index)}`} className="oi">
                  <Image
                    src={image}
                    alt=""
                    width={1000}
                    height={1120}
                    sizes="64px"
                    unoptimized={skipOptimiser(image)}
                  />
                  <span>
                    <strong>{item.productName}</strong>
                    <small>
                      Size {item.size} · Qty {item.qty}
                      {item.printText ? ` · Printed ${item.printText}` : ''}
                      {item.discount > 0 && item.offerTitle ? ` · ${item.offerTitle}` : ''}
                    </small>
                  </span>
                  <strong>{formatTaka(item.lineTotal)}</strong>
                </div>
              );
            })}
            <div
              className="srow"
              style={{ borderTop: '1px solid rgba(16,17,20,.12)', paddingTop: 14 }}
            >
              <span>Subtotal</span>
              <strong>{formatTaka(order.subtotal)}</strong>
            </div>
            {offerSavings > 0 ? (
              <div className="srow">
                <span>Offer savings</span>
                <strong className="save">−{formatTaka(offerSavings)}</strong>
              </div>
            ) : null}
            {order.coupon ? (
              <div className="srow">
                <span>Code {order.coupon.code}</span>
                <strong className="save">−{formatTaka(order.coupon.discount)}</strong>
              </div>
            ) : null}
            <div className="srow">
              <span>Delivery to {order.address.district}</span>
              <strong>{order.deliveryFee === 0 ? 'Free' : formatTaka(order.deliveryFee)}</strong>
            </div>
            <div className="srow tot">
              <span>Pay on delivery</span>
              <strong>{formatTaka(order.total)}</strong>
            </div>
          </div>
          <div
            className="card"
            style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 6 }}
          >
            <span className="lab">Delivering to</span>
            <strong>{order.customer.name}</strong>
            <span style={{ color: '#5A5C63', lineHeight: 1.5 }}>
              {order.address.line}, {order.address.upazila}, {order.address.district},{' '}
              {order.address.division}
            </span>
            <span className="small">
              {order.customer.email
                ? 'A secure tracking link was sent to your email.'
                : 'Keep your order number to track this order with your phone number.'}
            </span>
          </div>
          {session.status === 'signedIn' ? null : (
            <div
              className="card"
              style={{
                padding: 20,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                background: '#E6F46A',
                borderColor: '#101114',
              }}
            >
              <strong className="disp" style={{ fontSize: 26 }}>
                Save your details for next time
              </strong>
              <span style={{ lineHeight: 1.5 }}>
                Create an account with Google or an email link to see order history and saved
                addresses.
              </span>
              <Link href="/signup" className="btn" style={{ width: 'max-content' }}>
                Create account
              </Link>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
