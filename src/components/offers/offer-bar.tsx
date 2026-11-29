'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { offerLabel, type PublicOffer } from '@/lib/offers';

import { Countdown } from './countdown';

const ROTATE_MS = 7000;

/**
 * The offer strip above the store header (FR-R2-03): one live offer at a time with its end
 * countdown. With several, they take turns every few seconds, pausing while the pointer or focus
 * is on the strip; visitors who prefer reduced motion switch with the arrow instead.
 */
export function OfferBar({ offers }: { offers: PublicOffer[] }) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = offers.length;

  useEffect(() => {
    if (count < 2 || paused || reduce) return;
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % count);
    }, ROTATE_MS);
    return () => {
      clearInterval(id);
    };
  }, [count, paused, reduce]);

  const offer = offers[index % Math.max(count, 1)];
  if (!offer) return null;

  return (
    <div
      className="offer-bar"
      role="region"
      aria-label="Current offers"
      onMouseEnter={() => {
        setPaused(true);
      }}
      onMouseLeave={() => {
        setPaused(false);
      }}
      onFocus={() => {
        setPaused(true);
      }}
      onBlur={() => {
        setPaused(false);
      }}
    >
      <div className="wrap ob-row">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={offer.slug}
            className="ob-item"
            initial={reduce ? false : { y: 14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { y: -14, opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            <span className="ob-tag">{offerLabel(offer)}</span>
            <Link href={`/offers/${offer.slug}`} className="ob-text">
              {offer.announcementText ?? offer.title}
            </Link>
            <Countdown endsAt={offer.endsAt} className="ob-cd" />
          </motion.div>
        </AnimatePresence>
        {count > 1 ? (
          <button
            type="button"
            className="ob-next"
            onClick={() => {
              setIndex((i) => (i + 1) % count);
            }}
          >
            <span className="sr-only">Next offer</span>
            <span aria-hidden="true">
              {String((index % count) + 1)}/{String(count)} ›
            </span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
