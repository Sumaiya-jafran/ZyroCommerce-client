'use client';

import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { crestColours, monogram } from '@/lib/catalog/home';

import { SearchIcon } from './icons';
import { Reveal } from './reveal';

interface Team {
  name: string;
  slug: string;
  leagueSlug: string | null;
  leagueName: string | null;
  productCount: number;
}

/** Team finder: type a club or country, or narrow by league; matching teams reflow in place. */
export function TeamFinder({
  teams,
  leagues,
  whatsapp,
}: {
  teams: Team[];
  leagues: { name: string; slug: string }[];
  whatsapp: string | null;
}) {
  const [q, setQ] = useState('');
  const [league, setLeague] = useState('all');
  const segments = [{ name: 'All teams', slug: 'all' }, ...leagues.slice(0, 3)];
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return teams.filter(
      (t) =>
        (league === 'all' || t.leagueSlug === league) &&
        (!term ||
          t.name.toLowerCase().includes(term) ||
          (t.leagueName ?? '').toLowerCase().includes(term)),
    );
  }, [teams, q, league]);

  if (teams.length === 0) return null;
  return (
    <section className="wrap sec" id="teams" aria-labelledby="tf-h">
      <div className="tf">
        <Reveal className="tf-side">
          <span className="lab" style={{ color: '#5A5C63' }}>
            01 · Team finder
          </span>
          <h2 className="disp" id="tf-h" style={{ margin: 0, fontSize: 'clamp(44px, 5vw, 80px)' }}>
            Find your <em style={{ fontStyle: 'normal', color: '#0F3D2E' }}>team</em>
          </h2>
          <p>
            Type a club or country, or pick a league. Every team page shows its jerseys with stock
            by size.
          </p>
          <div className="tf-in">
            <SearchIcon size={20} />
            <label htmlFor="tfq" className="sr">
              Filter teams
            </label>
            <input
              id="tfq"
              type="text"
              placeholder="e.g. Argentina, Real Madrid"
              value={q}
              maxLength={60}
              autoComplete="off"
              onChange={(e) => {
                setQ(e.target.value);
              }}
            />
          </div>
          {segments.length > 2 ? (
            <div className="tf-seg" role="group" aria-label="League">
              {segments.map((s) => (
                <button
                  key={s.slug}
                  type="button"
                  aria-pressed={league === s.slug}
                  className={league === s.slug ? 'is-on' : ''}
                  onClick={() => {
                    setLeague(s.slug);
                  }}
                >
                  {s.name}
                </button>
              ))}
            </div>
          ) : null}
          <span className="szhint" aria-live="polite">
            {shown.length} of {teams.length} teams shown
          </span>
        </Reveal>
        <motion.div className="teams" layout>
          <AnimatePresence mode="popLayout">
            {shown.slice(0, 24).map((t) => {
              const [a, b] = crestColours(t.name);
              return (
                <motion.div
                  key={t.slug}
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.3 }}
                >
                  <Link href={`/shop?team=${t.slug}`} className="team">
                    <span
                      className="cr"
                      style={{ '--a': a, '--b': b } as React.CSSProperties}
                      aria-hidden="true"
                    >
                      {monogram(t.name)}
                    </span>
                    <span>
                      <strong>{t.name}</strong>
                      <small>
                        {t.leagueName ? `${t.leagueName} · ` : ''}
                        {t.productCount === 1 ? '1 jersey' : `${String(t.productCount)} jerseys`}
                      </small>
                    </span>
                  </Link>
                </motion.div>
              );
            })}
          </AnimatePresence>
          {shown.length === 0 ? (
            <div className="tf-empty">
              No team matches “{q.trim()}”.{' '}
              {whatsapp ? (
                <a href={whatsapp} target="_blank" rel="noopener noreferrer">
                  Ask on WhatsApp
                </a>
              ) : null}{' '}
              and we’ll check if we can get it.
            </div>
          ) : null}
        </motion.div>
      </div>
    </section>
  );
}
