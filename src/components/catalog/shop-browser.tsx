'use client';

import { motion } from 'framer-motion';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';

import { BestSellerCard } from '@/components/home/product-tiles';
import { staggerParent } from '@/components/home/reveal';
import { swatchFor } from '@/lib/catalog/colours';
import { shopHref } from '@/lib/catalog/query';
import type { CatalogFilters, ProductCard } from '@/lib/catalog/types';
import { SORT_OPTIONS } from '@/lib/catalog/types';
import { formatTaka } from '@/lib/money';
import { cn } from '@/lib/utils';

type Changes = Record<string, string | undefined>;

/** Reads and changes the shop URL; every filter lives there so results can be shared and bookmarked. */
function useShopUrl() {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const current = useMemo(() => Object.fromEntries(params), [params]);
  const go = (changes: Changes) => {
    start(() => {
      router.push(shopHref(current, changes), { scroll: false });
    });
  };
  return { params, current, go, pending };
}

const STEP = 5000; // ৳50 in paisa

/**
 * Shop page filters, active-filter chips and sort (design J-Shop). On wide screens the filters are
 * a sticky column; below 1100 px they open as a bottom sheet from the Filters button. The results
 * themselves are rendered on the server and passed in as children.
 */
export function ShopBrowser({
  filters,
  bounds,
  total,
  whatsapp,
  children,
}: {
  filters: CatalogFilters;
  bounds: { min: number; max: number } | null;
  total: number;
  whatsapp: string | null;
  children: React.ReactNode;
}) {
  const { params, go, pending } = useShopUrl();
  const [sheet, setSheet] = useState(false);
  const [teamQuery, setTeamQuery] = useState('');

  const category = params.get('category');
  const league = params.get('league');
  const team = params.get('team');
  const colour = params.get('colour');
  const sizes = new Set((params.get('sizes') ?? '').split(',').filter(Boolean));
  const inStock = params.get('inStock') === 'true';
  const maxParam = Number(params.get('maxPrice'));
  const maxPrice = Number.isFinite(maxParam) && maxParam > 0 ? maxParam * 100 : null;
  const sort = params.get('sort') ?? (params.get('q') ? 'relevance' : 'popular');

  // Escape closes the sheet; the page behind does not scroll while it is open.
  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSheet(false);
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [sheet]);

  const topCategories = filters.categories.filter((c) => c.productCount > 0);
  const teams = filters.teams
    .filter((t) => !league || t.leagueSlug === league)
    .filter((t) => t.name.toLowerCase().includes(teamQuery.trim().toLowerCase()));
  const shownTeams = teams
    .filter((t) => t.slug === team)
    .concat(teams.filter((t) => t.slug !== team))
    .slice(0, 8);

  const chips: { key: string; label: string; remove: Changes }[] = [];
  const named = <T extends { slug: string; name: string }>(list: T[], slug: string | null) =>
    list.find((x) => x.slug === slug)?.name ?? slug ?? '';
  if (category)
    chips.push({
      key: 'c',
      label: named(filters.categories, category),
      remove: { category: undefined },
    });
  if (league)
    chips.push({
      key: 'l',
      label: named(filters.leagues, league),
      remove: { league: undefined, team: undefined },
    });
  if (team)
    chips.push({ key: 't', label: named(filters.teams, team), remove: { team: undefined } });
  for (const size of sizes) {
    const rest = [...sizes].filter((s) => s !== size).join(',');
    chips.push({ key: `s-${size}`, label: `Size ${size}`, remove: { sizes: rest || undefined } });
  }
  if (colour) chips.push({ key: 'col', label: colour, remove: { colour: undefined } });
  if (maxPrice !== null)
    chips.push({
      key: 'p',
      label: `Up to ${formatTaka(maxPrice)}`,
      remove: { maxPrice: undefined },
    });
  if (inStock) chips.push({ key: 'st', label: 'In stock', remove: { inStock: undefined } });

  const clearAll = () => {
    const q = params.get('q');
    go({
      category: undefined,
      league: undefined,
      team: undefined,
      sizes: undefined,
      colour: undefined,
      minPrice: undefined,
      maxPrice: undefined,
      inStock: undefined,
      brand: undefined,
      q: q ?? undefined,
    });
  };

  return (
    <div className="plp">
      {sheet ? (
        <div
          className="sheet-bg"
          aria-hidden="true"
          onClick={() => {
            setSheet(false);
          }}
        />
      ) : null}
      <aside
        className={cn('filters', sheet && 'open')}
        aria-label="Filters"
        {...(sheet ? { role: 'dialog', 'aria-modal': true } : {})}
      >
        <div className="sheet-h">
          <strong className="disp" style={{ fontSize: 30 }}>
            Filters
          </strong>
          <button
            type="button"
            className="xbtn"
            aria-label="Close filters"
            onClick={() => {
              setSheet(false);
            }}
          >
            <CloseIcon />
          </button>
        </div>

        {topCategories.length > 0 ? (
          <OptionGroup
            title="Category"
            options={topCategories.map((c) => ({
              value: c.slug,
              label: c.name,
              n: c.productCount,
            }))}
            selected={category}
            onPick={(value) => {
              go({ category: value });
            }}
          />
        ) : null}
        {filters.leagues.length > 0 ? (
          <OptionGroup
            title="League"
            options={filters.leagues.map((l) => ({
              value: l.slug,
              label: l.name,
              n: l.productCount,
            }))}
            selected={league}
            onPick={(value) => {
              go({ league: value, team: undefined });
            }}
          />
        ) : null}
        {filters.teams.length > 0 ? (
          <div className="fgroup">
            <strong>Team</strong>
            <label className="sr" htmlFor="filter-team-q">
              Find a team
            </label>
            <input
              id="filter-team-q"
              className="inp-s"
              type="text"
              placeholder="Find a team"
              autoComplete="off"
              maxLength={60}
              value={teamQuery}
              onChange={(e) => {
                setTeamQuery(e.target.value);
              }}
            />
            {shownTeams.map((t) => (
              <OptionRow
                key={t.slug}
                label={t.name}
                n={t.productCount}
                on={t.slug === team}
                onToggle={() => {
                  go({ team: t.slug === team ? undefined : t.slug });
                }}
              />
            ))}
            {shownTeams.length === 0 ? (
              <p className="small">No team matches “{teamQuery}”.</p>
            ) : null}
          </div>
        ) : null}

        {filters.sizes.length > 0 ? (
          <div className="fgroup">
            <strong>
              Size{' '}
              <span className="lab" style={{ letterSpacing: 0 }}>
                in stock
              </span>
            </strong>
            <div className="fsz" role="group" aria-label="Size">
              {filters.sizes.map((size) => {
                const on = sizes.has(size);
                return (
                  <button
                    key={size}
                    type="button"
                    aria-pressed={on}
                    className={cn(on && 'is-on')}
                    onClick={() => {
                      const next = new Set(sizes);
                      if (on) next.delete(size);
                      else next.add(size);
                      go({ sizes: [...next].join(',') || undefined });
                    }}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {filters.colours.length > 0 ? (
          <div className="fgroup">
            <strong>Colour {colour ? <span>{colour}</span> : null}</strong>
            <div className="fcol" role="group" aria-label="Colour">
              {filters.colours.map((c) => {
                const on = colour?.toLowerCase() === c.name.toLowerCase();
                return (
                  <button
                    key={c.name}
                    type="button"
                    aria-pressed={on}
                    aria-label={`${c.name} (${String(c.productCount)})`}
                    title={c.name}
                    className={cn(on && 'is-on')}
                    style={{ '--c': swatchFor(c.name) } as React.CSSProperties}
                    onClick={() => {
                      go({ colour: on ? undefined : c.name });
                    }}
                  >
                    <i />
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {bounds ? (
          <PriceSlider
            key={maxPrice ?? 'none'}
            bounds={bounds}
            value={maxPrice}
            onCommit={(paisa) => {
              go({ maxPrice: paisa >= bounds.max ? undefined : String(Math.round(paisa / 100)) });
            }}
          />
        ) : null}

        <div className="fgroup">
          <button
            type="button"
            className={cn('toggle-row', inStock && 'is-on')}
            aria-pressed={inStock}
            onClick={() => {
              go({ inStock: inStock ? undefined : 'true' });
            }}
          >
            <span>In stock only</span>
            <span className="tg" aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-f">
          <button type="button" className="btn btn-o" onClick={clearAll}>
            Clear
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setSheet(false);
            }}
          >
            Show {total} {total === 1 ? 'result' : 'results'}
          </button>
        </div>
      </aside>

      <section aria-label="Results" aria-busy={pending}>
        <div className="plp-bar">
          <div className="active-f">
            <button
              type="button"
              className="btn btn-o fbtn"
              style={{ height: 44 }}
              aria-expanded={sheet}
              onClick={() => {
                setSheet(true);
              }}
            >
              Filters{chips.length > 0 ? ` (${String(chips.length)})` : ''}
            </button>
            {chips.map((c) => (
              <button
                key={c.key}
                type="button"
                className="chip-x"
                aria-label={`Remove filter ${c.label}`}
                onClick={() => {
                  go(c.remove);
                }}
              >
                {c.label}
                <span>
                  <CloseIcon />
                </span>
              </button>
            ))}
            {chips.length > 0 ? (
              <button type="button" className="linkbtn" onClick={clearAll}>
                Clear all
              </button>
            ) : null}
          </div>
          <div className="sortrow">
            <label htmlFor="shop-sort">Sort</label>
            <select
              id="shop-sort"
              value={sort}
              onChange={(e) => {
                go({ sort: e.target.value === 'popular' ? undefined : e.target.value });
              }}
            >
              {SORT_OPTIONS.filter((o) => o.value !== 'relevance' || params.get('q')).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.value === 'popular' ? 'Popularity' : o.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div style={{ opacity: pending ? 0.55 : 1, transition: 'opacity .2s' }}>
          {total === 0 ? <NoResults whatsapp={whatsapp} onClear={clearAll} /> : children}
        </div>
      </section>
    </div>
  );
}

function OptionGroup({
  title,
  options,
  selected,
  onPick,
}: {
  title: string;
  options: { value: string; label: string; n: number }[];
  selected: string | null;
  onPick: (value: string | undefined) => void;
}) {
  return (
    <div className="fgroup" role="group" aria-label={title}>
      <strong>{title}</strong>
      {options.map((o) => (
        <OptionRow
          key={o.value}
          label={o.label}
          n={o.n}
          on={o.value === selected}
          onToggle={() => {
            onPick(o.value === selected ? undefined : o.value);
          }}
        />
      ))}
    </div>
  );
}

/** One choice per group (the API filters by one category, league and team at a time). */
function OptionRow({
  label,
  n,
  on,
  onToggle,
}: {
  label: string;
  n: number;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <label className="fopt">
      <input type="checkbox" checked={on} onChange={onToggle} />
      {label}
      <small>{n}</small>
    </label>
  );
}

/** Maximum price. Applied when the shopper lets go, not on every step, so the URL is not flooded. */
function PriceSlider({
  bounds,
  value,
  onCommit,
}: {
  bounds: { min: number; max: number };
  value: number | null;
  onCommit: (paisa: number) => void;
}) {
  const min = Math.floor(bounds.min / STEP) * STEP;
  const max = Math.ceil(bounds.max / STEP) * STEP;
  const [draft, setDraft] = useState(Math.min(max, Math.max(min, value ?? max)));
  const committed = useRef(draft);
  const commit = () => {
    if (committed.current === draft) return;
    committed.current = draft;
    onCommit(draft);
  };
  return (
    <div className="fgroup">
      <strong>
        Price <span>up to {formatTaka(draft)}</span>
      </strong>
      <label className="sr" htmlFor="filter-max-price">
        Maximum price
      </label>
      <input
        id="filter-max-price"
        className="range2"
        type="range"
        min={min}
        max={max}
        step={STEP}
        value={draft}
        aria-valuetext={formatTaka(draft)}
        onChange={(e) => {
          setDraft(Number(e.target.value));
        }}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
    </div>
  );
}

function NoResults({ whatsapp, onClear }: { whatsapp: string | null; onClear: () => void }) {
  return (
    <div className="empty">
      <span className="big" aria-hidden="true">
        0
      </span>
      <h2 className="disp" style={{ margin: 0, fontSize: 40 }}>
        No jerseys match
      </h2>
      <p style={{ margin: 0, color: '#5A5C63' }}>
        Try removing a filter, or ask us on WhatsApp and we’ll check if we can source it.
      </p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button type="button" className="btn" onClick={onClear}>
          Clear filters
        </button>
        {whatsapp ? (
          <a href={whatsapp} className="btn btn-o" target="_blank" rel="noopener noreferrer">
            Ask on WhatsApp
          </a>
        ) : null}
      </div>
    </div>
  );
}

/** Result cards; they rise in one after another each time the results change. */
export function ShopGrid({
  products,
  whatsapp,
}: {
  products: ProductCard[];
  whatsapp: string | null;
}) {
  const key = products.map((p) => p.id).join(',');
  return (
    <motion.div
      key={key}
      className="pgrid"
      variants={staggerParent}
      initial="hidden"
      animate="shown"
    >
      {products.map((p) => (
        <BestSellerCard key={p.id} p={p} whatsapp={whatsapp} />
      ))}
    </motion.div>
  );
}

/** Numbered pages with previous and next. Links, so every page has its own address. */
export function ShopPager({ page, pages }: { page: number; pages: number }) {
  const { go } = useShopUrl();
  const numbers = pageNumbers(page, pages);
  const to = (n: number) => {
    go({ page: n === 1 ? undefined : String(n) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  return (
    <nav className="pager" aria-label="Pagination">
      <button
        type="button"
        aria-label="Previous page"
        disabled={page <= 1}
        onClick={() => {
          to(page - 1);
        }}
      >
        ←
      </button>
      {numbers.map((n, i) =>
        n === null ? (
          <span
            key={`gap-${String(i)}`}
            aria-hidden="true"
            style={{ alignSelf: 'center', padding: '0 4px' }}
          >
            …
          </span>
        ) : (
          <button
            key={n}
            type="button"
            className={cn(n === page && 'is-on')}
            aria-current={n === page ? 'page' : undefined}
            aria-label={`Page ${String(n)}`}
            onClick={() => {
              to(n);
            }}
          >
            {n}
          </button>
        ),
      )}
      <button
        type="button"
        aria-label="Next page"
        disabled={page >= pages}
        onClick={() => {
          to(page + 1);
        }}
      >
        →
      </button>
    </nav>
  );
}

/** 1 … 4 5 6 … 12: first, last and the pages around the current one. */
export function pageNumbers(page: number, pages: number): (number | null)[] {
  const wanted = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const sorted = [...wanted].sort((a, b) => a - b);
  const out: (number | null)[] = [];
  for (const n of sorted) {
    const last = out[out.length - 1];
    if (typeof last === 'number' && n - last > 1) out.push(null);
    out.push(n);
  }
  return out;
}

function CloseIcon() {
  return (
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
  );
}
