'use client';

import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';

import { browserApi } from '@/lib/api/browser';
import type { ProductCard } from '@/lib/catalog/types';

import { HangingJersey } from './product-tiles';
import { Reveal, staggerParent } from './reveal';

import { cn } from '@/lib/utils';

const SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'popular', label: 'Popularity' },
] as const;
type Sort = (typeof SORTS)[number]['value'];

/** "This season's kits": jerseys on a clothes rail, filtered by category and sorted live. */
export function KitRail({
  initial,
  categories,
  whatsapp,
}: {
  initial: ProductCard[];
  categories: { name: string; slug: string }[];
  whatsapp: string | null;
}) {
  const [tab, setTab] = useState<string>('all');
  const [sort, setSort] = useState<Sort>('newest');
  const [items, setItems] = useState(initial);
  const [state, setState] = useState<'ready' | 'loading' | 'error'>('ready');
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    let live = true;
    setState('loading');
    browserApi
      .GET('/catalog/products', {
        params: { query: { sort, pageSize: 10, ...(tab === 'all' ? {} : { category: tab }) } },
      })
      .then(({ data }) => {
        if (!live) return;
        if (data) {
          setItems(data.items);
          setState('ready');
        } else setState('error');
      })
      .catch(() => {
        if (live) setState('error');
      });
    return () => {
      live = false;
    };
  }, [tab, sort]);

  const tabs = [{ name: 'All', slug: 'all' }, ...categories.slice(0, 4)];

  return (
    <section
      className="wrap"
      aria-labelledby="rail-h"
      style={{ paddingBottom: 'clamp(72px, 9vw, 130px)' }}
    >
      <Reveal className="sh">
        <div>
          <span className="lab">02 · Fresh off the rail</span>
          <h2 className="disp" id="rail-h">
            New in <em>kits</em>
          </h2>
        </div>
        <div className="sortrow">
          <div className="tabs" role="group" aria-label="Filter kits by category">
            {tabs.map((t) => (
              <button
                key={t.slug}
                type="button"
                aria-pressed={tab === t.slug}
                className={cn('tab', tab === t.slug && 'is-on')}
                onClick={() => {
                  setTab(t.slug);
                }}
              >
                {tab === t.slug ? <motion.span layoutId="tab-pill" className="tab-pill" /> : null}
                <span className="tab-txt">{t.name}</span>
              </button>
            ))}
          </div>
          <span className="sortsel">
            <label htmlFor="rail-sort">Sort</label>
            <select
              id="rail-sort"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as Sort);
              }}
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </span>
        </div>
      </Reveal>
      <div className="rail-wrap" aria-busy={state === 'loading'}>
        <div className="pipe" aria-hidden="true" />
        <motion.div
          key={`${tab}-${sort}`}
          className="rail"
          variants={staggerParent}
          initial="hidden"
          whileInView="shown"
          viewport={{ once: true, margin: '0px 0px -10% 0px' }}
          style={{ opacity: state === 'loading' ? 0.5 : 1 }}
        >
          {items.map((p) => (
            <HangingJersey key={p.id} p={p} whatsapp={whatsapp} />
          ))}
        </motion.div>
        {state === 'error' ? (
          <p className="err" role="alert">
            Jerseys could not be loaded. Please try again.
          </p>
        ) : items.length === 0 && state === 'ready' ? (
          <p className="szhint">No jerseys here yet.</p>
        ) : null}
      </div>
    </section>
  );
}
