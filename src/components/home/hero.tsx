'use client';

import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type Variants,
} from 'framer-motion';
import Link from 'next/link';
import { useState } from 'react';

import { EASE } from './reveal';
import { ArrowIcon, CheckIcon } from './icons';
import { JerseyImage } from './jersey-image';

export interface FeaturedJersey {
  front: string;
  back: string | null;
  alt: string;
  href: string;
}

const SAMPLE: FeaturedJersey = {
  front: '/demo/twelfth/buriganga-home.webp',
  back: '/demo/twelfth/buriganga-home-back-12.webp',
  alt: 'Featured jersey, front view',
  href: '/shop?sort=newest',
};

const copy: Variants = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.08 } },
};
const line: Variants = {
  hidden: { opacity: 0, y: 28 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.8, ease: EASE } },
};

const TAPE =
  'New season ✦ Clubs ✦ International ✦ Retro ✦ Cash on Delivery ✦ Delivery across Bangladesh ✦';

/**
 * The homepage hero: copy that rises in line by line, a jersey that turns to show its back, and
 * a pitch-green disc, a big "12" and chips that drift with the pointer (Framer Motion springs).
 * Every motion stops for visitors who prefer reduced motion.
 */
export function Hero({
  featured,
  sizeRange,
}: {
  featured: FeaturedJersey | null;
  sizeRange: string | null;
}) {
  const jersey = featured ?? SAMPLE;
  // The design's sample is a cut-out; real product photos have their own background, so they
  // sit in a round frame on the disc instead of a square box over it.
  const photo = featured !== null;
  const fit = photo ? 'cover' : 'contain';
  const reduce = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 120, damping: 20 });
  const sy = useSpring(my, { stiffness: 120, damping: 20 });
  const discX = useTransform(sx, (v) => v * -14);
  const discY = useTransform(sy, (v) => v * -14);
  const bigX = useTransform(sx, (v) => v * 22);
  const bigY = useTransform(sy, (v) => v * 22);
  const shirtX = useTransform(sx, (v) => v * 10);
  const shirtY = useTransform(sy, (v) => v * 10);

  const chips = [
    { key: 'c1', text: sizeRange ? `Sizes ${sizeRange}` : 'Every size listed', delay: 0 },
    { key: 'c2', text: 'Size chart on product pages', delay: -1.4 },
    { key: 'c3', text: 'Pay on delivery', delay: -2.6 },
  ];

  return (
    <section className="hero" aria-labelledby="hero-h">
      <div className="hero-bgword" aria-hidden="true">
        <div>
          <span>Matchday Matchday</span>
          <span>Matchday Matchday</span>
        </div>
      </div>
      <div className="wrap hero-grid">
        <motion.div className="h-copy" variants={copy} initial="hidden" animate="shown">
          <motion.span className="pill" variants={line}>
            <b>NEW</b>Fresh kits every week
          </motion.span>
          <motion.h1 className="h1 disp" id="hero-h" variants={line}>
            <span>Find your team.</span>
            <span className="hl">
              Wear the{' '}
              <span className="hl-word">
                badge.
                <motion.span
                  className="hl-mark"
                  aria-hidden="true"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.9, delay: 0.7, ease: EASE }}
                />
              </span>
            </span>
          </motion.h1>
          <motion.p variants={line}>
            Club, international and retro jerseys with stock shown for every size. Order as a guest
            and pay cash when it arrives.
          </motion.p>
          <motion.div className="h-ctas" variants={line}>
            <Link href="/shop?sort=newest" className="btn">
              Shop new in
              <ArrowIcon />
            </Link>
            <Link href="#teams" className="btn btn-o">
              Find your team
            </Link>
          </motion.div>
          <motion.div className="trust-chips" variants={line}>
            <span className="tchip">
              <i>৳</i>Cash on Delivery
            </span>
            <span className="tchip">
              <i>
                <CheckIcon size={12} />
              </i>
              Guest checkout
            </span>
            <span className="tchip">
              <i>→</i>Delivery across Bangladesh
            </span>
          </motion.div>
        </motion.div>

        <div
          className="stage"
          onPointerMove={(e) => {
            if (reduce || e.pointerType !== 'mouse') return;
            const r = e.currentTarget.getBoundingClientRect();
            mx.set((e.clientX - r.left) / r.width - 0.5);
            my.set((e.clientY - r.top) / r.height - 0.5);
          }}
          onPointerEnter={() => {
            setPaused(true);
          }}
          onPointerLeave={() => {
            mx.set(0);
            my.set(0);
            setPaused(false);
          }}
        >
          <motion.div className="big12" aria-hidden="true" style={{ x: bigX, y: bigY, rotate: 8 }}>
            12
          </motion.div>
          <motion.div
            className="disc"
            aria-hidden="true"
            style={{ x: discX, y: discY }}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1, ease: EASE }}
          />
          <motion.div className="flip" style={{ x: shirtX, y: shirtY }}>
            <Link href={jersey.href} aria-label={jersey.alt}>
              <motion.div
                className={photo ? 'flip-in is-photo' : 'flip-in'}
                animate={
                  reduce || paused || !jersey.back
                    ? { rotateY: 0 }
                    : { rotateY: [0, 0, 180, 180, 360] }
                }
                transition={
                  reduce || paused || !jersey.back
                    ? { duration: 0.6, ease: EASE }
                    : {
                        duration: 9,
                        times: [0, 0.38, 0.5, 0.88, 1],
                        ease: [0.7, 0, 0.3, 1],
                        repeat: Infinity,
                      }
                }
              >
                <div className="face">
                  <JerseyImage
                    src={jersey.front}
                    alt={jersey.alt}
                    sizes="(max-width: 1100px) 70vw, 40vw"
                    priority
                    fit={fit}
                  />
                </div>
                {jersey.back ? (
                  <div className="face back-face" aria-hidden="true">
                    <JerseyImage
                      src={jersey.back}
                      alt=""
                      sizes="(max-width: 1100px) 70vw, 40vw"
                      fit={fit}
                    />
                  </div>
                ) : null}
              </motion.div>
            </Link>
          </motion.div>
          {chips.map((chip) => (
            <motion.span
              key={chip.key}
              className={`chip ${chip.key}`}
              animate={reduce ? undefined : { y: [0, -10, 0] }}
              transition={{ duration: 4, ease: 'easeInOut', repeat: Infinity, delay: chip.delay }}
            >
              <i>
                <CheckIcon />
              </i>
              {chip.text}
            </motion.span>
          ))}
        </div>
      </div>
      <div className="tape" aria-hidden="true">
        <div>
          <span>{TAPE}</span>
          <span>{TAPE}</span>
        </div>
      </div>
    </section>
  );
}
