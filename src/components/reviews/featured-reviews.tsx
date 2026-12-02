'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';

import { JerseyImage } from '@/components/home/jersey-image';
import { Reveal, riseChild, staggerParent } from '@/components/home/reveal';
import { fallbackImage } from '@/lib/catalog/home';
import type { FeaturedReview } from '@/lib/catalog/types';

import { reviewDate, Stars } from './stars';

/**
 * Homepage reviews (R2-5, FR-R2-21): approved reviews staff chose to feature, each linking to its
 * jersey. Hidden when none are featured.
 */
export function FeaturedReviews({ reviews }: { reviews: FeaturedReview[] }) {
  if (reviews.length === 0) return null;
  return (
    <section
      className="wrap"
      aria-labelledby="fr-h"
      style={{ paddingBottom: 'clamp(72px, 9vw, 130px)' }}
    >
      <Reveal className="sh">
        <div>
          <span className="lab">From verified buyers</span>
          <h2 className="disp" id="fr-h">
            What fans <em>say</em>
          </h2>
        </div>
      </Reveal>
      <motion.ul
        className="fr"
        variants={staggerParent}
        initial="hidden"
        whileInView="shown"
        viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      >
        {reviews.map((r) => (
          <motion.li key={r.id} className="fr-card" variants={riseChild}>
            <Stars value={r.rating} size={18} />
            <blockquote className="fr-quote">
              <p>{r.body}</p>
            </blockquote>
            <span className="rv-by">
              {r.authorName} <span className="rv-ver">Verified buyer</span>
              <span className="rv-date"> · {reviewDate(r.createdAt)}</span>
            </span>
            <Link href={`/products/${r.product.slug}`} className="fr-prod">
              <span className="fr-img">
                <JerseyImage
                  src={r.product.image?.url ?? fallbackImage(r.product.slug)}
                  alt=""
                  sizes="56px"
                />
              </span>
              <span>{r.product.name}</span>
            </Link>
          </motion.li>
        ))}
      </motion.ul>
    </section>
  );
}
