'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import type { ProductCard } from '@/lib/catalog/types';
import { POLICY_PAGES } from '@/lib/policies';

import { ArrowIcon, WhatsAppIcon } from './icons';
import { JerseyImage } from './jersey-image';
import { BestSellerCard } from './product-tiles';
import { EASE, Reveal, riseChild, staggerParent } from './reveal';

export function LeagueRow({
  leagues,
}: {
  leagues: { name: string; slug: string; productCount: number }[];
}) {
  if (leagues.length === 0) return null;
  const colours = ['#3B2A63', '#B5541F', '#1F4E9C', '#B3261E', '#14213D', '#0F3D2E', '#5A5C63'];
  return (
    <section
      className="wrap"
      aria-labelledby="lg-h"
      style={{ paddingTop: 'clamp(48px, 6vw, 80px)' }}
    >
      <Reveal className="sh">
        <div>
          <span className="lab">Shop by league</span>
          <h2 className="disp" id="lg-h" style={{ fontSize: 'clamp(32px, 3.4vw, 48px)' }}>
            Pick a <em>league</em>
          </h2>
        </div>
      </Reveal>
      <motion.nav
        className="leagues"
        aria-label="Leagues"
        variants={staggerParent}
        initial="hidden"
        whileInView="shown"
        viewport={{ once: true }}
      >
        {leagues.map((l, i) => (
          <motion.div key={l.slug} variants={riseChild} style={{ flex: 'none' }}>
            <Link
              href={`/shop?league=${l.slug}`}
              className="lg"
              style={{ '--c': colours[i % colours.length] } as React.CSSProperties}
            >
              <i aria-hidden="true">{l.name.slice(0, 2).toUpperCase()}</i>
              <span>
                {l.name}
                <small>
                  {l.productCount === 1 ? '1 jersey' : `${String(l.productCount)} jerseys`}
                </small>
              </span>
            </Link>
          </motion.div>
        ))}
      </motion.nav>
    </section>
  );
}

const TILE_IMAGES = [
  '/demo/twelfth/padma-home.webp',
  '/demo/twelfth/teesta-home.webp',
  '/demo/twelfth/retro-94.webp',
  '/demo/twelfth/cricket-navy.webp',
  '/demo/twelfth/training-volt.webp',
];

/** Category tiles: the first five top categories, then a dark "all jerseys" band. */
export function CategoryTiles({
  categories,
}: {
  categories: { name: string; slug: string; productCount: number }[];
}) {
  const tiles = categories.slice(0, 5);
  if (tiles.length === 0) return null;
  return (
    <section
      className="wrap"
      aria-labelledby="cat-h"
      style={{ paddingBottom: 'clamp(72px, 9vw, 130px)' }}
    >
      <Reveal className="sh">
        <div>
          <span className="lab">03 · Shop by category</span>
          <h2 className="disp" id="cat-h">
            Pick your <em>side</em>
          </h2>
        </div>
      </Reveal>
      <motion.div
        className="cats"
        variants={staggerParent}
        initial="hidden"
        whileInView="shown"
        viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      >
        {tiles.map((c, i) => (
          <motion.div key={c.slug} variants={riseChild} className={`cat-cell k${String(i + 1)}`}>
            <Link href={`/shop?category=${c.slug}`} className={`cat k${String(i + 1)}`}>
              <span className="lab">
                {c.productCount === 1 ? '1 jersey' : `${String(c.productCount)} jerseys`}
              </span>
              <h3 className="disp">{c.name}</h3>
              <span className="go" aria-hidden="true">
                <ArrowIcon size={20} />
              </span>
              <span className="cat-img" aria-hidden="true">
                <JerseyImage
                  src={TILE_IMAGES[i] ?? TILE_IMAGES[0] ?? ''}
                  alt=""
                  sizes="(max-width: 720px) 50vw, 30vw"
                />
              </span>
            </Link>
          </motion.div>
        ))}
        <motion.div variants={riseChild} className="cat-cell k6">
          <Link href="/shop" className="cat k6">
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                position: 'relative',
                zIndex: 1,
                flex: 1,
              }}
            >
              <span className="lab" style={{ color: '#9A9CA3' }}>
                Every team · every size
              </span>
              <h3 className="disp">All jerseys</h3>
              <p>Sold-out sizes stay visible, so you always know what’s left.</p>
            </div>
            <span className="go" aria-hidden="true">
              <ArrowIcon size={20} />
            </span>
          </Link>
        </motion.div>
      </motion.div>
    </section>
  );
}

export function BestSellers({
  products,
  whatsapp,
}: {
  products: ProductCard[];
  whatsapp: string | null;
}) {
  if (products.length === 0) return null;
  return (
    <section
      className="wrap"
      aria-labelledby="bs-h"
      style={{ paddingBottom: 'clamp(72px, 9vw, 130px)' }}
    >
      <Reveal className="sh">
        <div>
          <span className="lab">04 · Most popular</span>
          <h2 className="disp" id="bs-h">
            Best <em>sellers</em>
          </h2>
        </div>
        <Link href="/shop?sort=popular" className="btn btn-o">
          View all
        </Link>
      </Reveal>
      <motion.div
        className="bs"
        variants={staggerParent}
        initial="hidden"
        whileInView="shown"
        viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      >
        {products.map((p, i) => (
          <BestSellerCard key={p.id} p={p} rank={i + 1} whatsapp={whatsapp} />
        ))}
      </motion.div>
    </section>
  );
}

const STEPS = [
  [
    'Pick jersey and size',
    'Check the size chart on the product page. Sold-out sizes are shown, never hidden.',
  ],
  [
    'Check out as a guest',
    'Name, phone and address by division, district and upazila. No account needed.',
  ],
  [
    'We confirm your order',
    'We check your order, and may call you, before it ships, so nothing goes out by mistake.',
  ],
  [
    'Pay cash on delivery',
    'Pay the courier when your parcel arrives. Track it any time with your order number.',
  ],
] as const;

export function HowItWorks() {
  return (
    <section
      className="wrap"
      aria-labelledby="how-h"
      style={{ paddingBottom: 'clamp(72px, 9vw, 130px)' }}
    >
      <Reveal className="how">
        <div className="sh">
          <div>
            <span className="lab">05 · How ordering works</span>
            <h2 className="disp" id="how-h">
              Four steps. <em style={{ color: '#E6F46A' }}>Cash at the door.</em>
            </h2>
          </div>
        </div>
        <motion.ol
          className="steps"
          variants={staggerParent}
          initial="hidden"
          whileInView="shown"
          viewport={{ once: true }}
        >
          <motion.span
            className="steps-line"
            aria-hidden="true"
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1.6, ease: [0.65, 0, 0.35, 1], delay: 0.3 }}
          />
          {STEPS.map(([title, text], i) => (
            <motion.li key={title} className="how-step" variants={riseChild}>
              <b>{i + 1}</b>
              <h3>{title}</h3>
              <p>{text}</p>
            </motion.li>
          ))}
        </motion.ol>
        <div className="how-note">
          <span>Log in with Google or an email link to save addresses</span>
          <span>Order history with live status</span>
          <span>Online payment coming later</span>
        </div>
      </Reveal>
    </section>
  );
}

const NAME = 'RAHMAN';

/** "Your name. Your number." band for name and number printing (R2-3). */
export function PrintingBand({ whatsapp }: { whatsapp: string | null }) {
  const [tick, setTick] = useState(NAME.length);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => {
      setTick((t) => (t + 1) % 16);
    }, 260);
    return () => {
      clearInterval(id);
    };
  }, []);
  const typed = NAME.slice(0, Math.min(NAME.length, tick));
  return (
    <section
      className="wrap"
      aria-labelledby="soon-h"
      style={{ paddingBottom: 'clamp(72px, 9vw, 130px)' }}
    >
      <Reveal className="soon">
        <div className="soon-copy">
          <span className="rbadge">New: printing</span>
          <h2 className="disp" id="soon-h">
            Your name. Your number.
          </h2>
          <p>
            Add your name and number to jerseys that offer printing. Choose it on the product page
            under the sizes; we print it before your order ships.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link href="/shop" className="btn">
              Shop jerseys
            </Link>
            {whatsapp ? (
              <a href={whatsapp} className="btn btn-o" target="_blank" rel="noopener noreferrer">
                Ask on WhatsApp
              </a>
            ) : null}
          </div>
        </div>
        <motion.div
          className="soon-art"
          aria-hidden="true"
          animate={{ y: [0, -14, 0], rotate: [0, 3, 0] }}
          transition={{ duration: 5, ease: 'easeInOut', repeat: Infinity }}
        >
          <div className="soon-img">
            <JerseyImage src="/demo/twelfth/buriganga-home-back.webp" alt="" sizes="380px" />
          </div>
          <span className="nm2">
            <span className="typed">{typed || ' '}</span>
          </span>
          <span className="nb2">10</span>
        </motion.div>
      </Reveal>
    </section>
  );
}

export function HelpBand({ whatsapp }: { whatsapp: string | null }) {
  const cards = [
    ['Cash on Delivery', 'Pay when your parcel arrives, anywhere in Bangladesh.'],
    ['Size charts', 'Product pages show their measurements before you choose a size.'],
    ['Returns', 'Clear rules on our return policy page. Read them before you order.'],
    ['Help on WhatsApp', 'Ask about sizes, stock or your order and talk to a real person.'],
  ] as const;
  return (
    <section
      className="wrap"
      aria-label="Help and policies"
      style={{ paddingBottom: 'clamp(72px, 9vw, 130px)' }}
    >
      <motion.div
        className="trust"
        variants={staggerParent}
        initial="hidden"
        whileInView="shown"
        viewport={{ once: true }}
      >
        {cards.map(([title, text]) => (
          <motion.article
            key={title}
            className="tr"
            variants={riseChild}
            whileHover={{ y: -4 }}
            transition={{ ease: EASE }}
          >
            <h3>{title}</h3>
            <p>{text}</p>
          </motion.article>
        ))}
      </motion.div>
      <nav className="pol" aria-label="Store policies">
        {POLICY_PAGES.map((p) => (
          <Link key={p.slug} href={`/policies/${p.slug}`}>
            {p.title} <span aria-hidden="true">→</span>
          </Link>
        ))}
      </nav>
      {whatsapp ? (
        <div className="wa-band" style={{ marginTop: 16 }}>
          <div>
            <strong>Can’t find your team or size?</strong>
            <small>Message us. We reply during shop hours.</small>
          </div>
          <a href={whatsapp} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon size={20} />
            Chat on WhatsApp
          </a>
        </div>
      ) : null}
    </section>
  );
}
