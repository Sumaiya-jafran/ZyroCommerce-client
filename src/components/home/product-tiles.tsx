'use client';

import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';

import type { ProductCard } from '@/lib/catalog/types';
import { fallbackImage, percentOff, STOCK_COLOUR, stockSummary } from '@/lib/catalog/home';
import { formatTaka } from '@/lib/money';
import { offerLabel } from '@/lib/offers';

import { HangerIcon } from './icons';
import { JerseyImage } from './jersey-image';
import { QuickAdd } from './quick-add';
import { dropChild, riseChild } from './reveal';

import { WishlistButton } from '@/components/wishlist/wishlist-button';
import { cn } from '@/lib/utils';

function Price({ p, showOff = false }: { p: ProductCard; showOff?: boolean }) {
  return (
    <span className="price">
      <span>{formatTaka(p.price)}</span>
      {p.onSale ? (
        <>
          <s>{formatTaka(p.originalPrice)}</s>
          {showOff ? <span className="off">−{percentOff(p.price, p.originalPrice)}%</span> : null}
        </>
      ) : null}
    </span>
  );
}

/** "50% off", "Buy 1 get 1 free"…: the product's live offer (A-97). */
function OfferTag({ p }: { p: ProductCard }) {
  return p.offer ? <span className="offer-tag">{offerLabel(p.offer)}</span> : null;
}

function StockLine({ p, short = false }: { p: ProductCard; short?: boolean }) {
  const s = stockSummary(p);
  return (
    <span className="st" style={{ '--sc': STOCK_COLOUR[s.level] } as React.CSSProperties}>
      <i />
      {short ? s.short : s.text}
    </span>
  );
}

function OutOfStockAsk({ p, whatsapp }: { p: ProductCard; whatsapp: string | null }) {
  if (!whatsapp) return null;
  const href = `${whatsapp.split('?')[0] ?? whatsapp}?text=${encodeURIComponent(`Hi, will ${p.name} be back in stock?`)}`;
  return (
    <a
      className="wa-btn"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Ask about ${p.name} on WhatsApp`}
    >
      Ask on WhatsApp for restock
    </a>
  );
}

/** A jersey hanging on the rail: drops in, swings on hover (CSS), tag shows the price. */
export function HangingJersey({ p, whatsapp }: { p: ProductCard; whatsapp: string | null }) {
  const oos = !p.inStock;
  const img = p.image?.url ?? fallbackImage(p.slug);
  return (
    <motion.article className={cn('hang', oos && 'oos')} variants={dropChild} layout>
      <Link href={`/products/${p.slug}`} className="swing" aria-label={p.name}>
        <HangerIcon />
        <div className="hang-img">
          <JerseyImage
            src={img}
            alt={p.image?.altText ?? p.name}
            sizes="(max-width: 720px) 68vw, 290px"
          />
          {oos ? <span className="oos-tag">Sold out</span> : <OfferTag p={p} />}
          <span className="stag">
            <span className="lab" style={{ fontSize: 10, color: '#5A5C63' }}>
              {p.league?.name ?? 'Jersey'}
            </span>
            <strong>{formatTaka(p.price)}</strong>
          </span>
        </div>
      </Link>
      <div className="hang-meta2">
        <div className="top">
          <div>
            <strong>{p.name}</strong>
            <small>{[p.team?.name, p.league?.name].filter(Boolean).join(' · ') || 'Jersey'}</small>
          </div>
          <div className="hang-side">
            <Price p={p} />
            <WishlistButton productId={p.id} productName={p.name} />
          </div>
        </div>
        <StockLine p={p} />
        {oos ? (
          <OutOfStockAsk p={p} whatsapp={whatsapp} />
        ) : (
          <>
            <QuickAdd product={p} />
            <span className="szhint">Tap a size to add · crossed-out sizes are sold out</span>
          </>
        )}
      </div>
    </motion.article>
  );
}

/** Best-seller card: rank badge, back photo on hover, quick add. */
export function BestSellerCard({
  p,
  rank,
  whatsapp,
  badge,
}: {
  p: ProductCard;
  /** Best-seller position; left out on offer pages. */
  rank?: number;
  whatsapp: string | null;
  /** A note under the name, such as the wishlist's "Back in stock". */
  badge?: React.ReactNode;
}) {
  const oos = !p.inStock;
  const img = p.image?.url ?? fallbackImage(p.slug);
  return (
    <motion.article className={cn('pc', oos && 'oos')} variants={riseChild}>
      <div className="pimg-box">
        <Link href={`/products/${p.slug}`} className="pimg" aria-label={p.name}>
          {rank !== undefined ? (
            <span className="rank" aria-label={`Rank ${String(rank)}`}>
              #{rank}
            </span>
          ) : null}
          <span className="pimg-in">
            <JerseyImage
              src={img}
              alt={p.image?.altText ?? p.name}
              sizes="(max-width: 1100px) 50vw, 25vw"
            />
          </span>
          {p.hoverImage ? (
            <span className="pimg-in pimg-back" aria-hidden="true">
              <JerseyImage src={p.hoverImage.url} alt="" sizes="(max-width: 1100px) 50vw, 25vw" />
            </span>
          ) : null}
          {oos ? <span className="oos-tag">Sold out</span> : <OfferTag p={p} />}
        </Link>
        <WishlistButton productId={p.id} productName={p.name} />
      </div>
      <span className="pc-nm">{p.name}</span>
      {badge}
      <div className="meta">
        <Price p={p} showOff />
        <StockLine p={p} short />
      </div>
      {oos ? <OutOfStockAsk p={p} whatsapp={whatsapp} /> : <QuickAdd product={p} />}
    </motion.article>
  );
}

export { AnimatePresence };
