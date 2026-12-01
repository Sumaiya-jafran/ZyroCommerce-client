'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { useCustomerSession } from '@/lib/auth/use-customer-session';
import { logoMark } from '@/lib/brand';
import { useCart } from '@/lib/cart/use-cart';
import { formatTaka } from '@/lib/money';
import { useWishlist } from '@/lib/wishlist/use-wishlist';

import { HeartIcon, SearchIcon, TruckIcon, UserIcon, WhatsAppIcon } from './icons';

import { cn } from '@/lib/utils';

export interface HeaderData {
  shopName: string;
  whatsapp: string | null;
  freeDeliveryThreshold: number | null;
  categories: { name: string; slug: string }[];
  teams: { name: string; slug: string; leagueName: string | null }[];
  leagues: { name: string; slug: string; productCount: number }[];
}

interface Suggestion {
  id: string;
  label: string;
  sub: string;
  type: 'Team' | 'League' | 'Search';
  href: string;
}

function tickerItems(data: HeaderData): { text: string; strong: boolean }[] {
  return [
    { text: 'Cash on Delivery across Bangladesh', strong: true },
    ...(data.freeDeliveryThreshold !== null
      ? [
          {
            text: `Free delivery on orders over ${formatTaka(data.freeDeliveryThreshold)}`,
            strong: false,
          },
        ]
      : []),
    { text: 'No account needed: check out as a guest', strong: true },
    ...(data.whatsapp ? [{ text: 'Questions? Chat with us on WhatsApp', strong: false }] : []),
    { text: 'Size chart on product pages', strong: true },
    { text: 'Track your order with order number and phone', strong: false },
  ];
}

export function StoreHeader({ data }: { data: HeaderData }) {
  const items = tickerItems(data);
  const [menu, setMenu] = useState(false);
  const reduce = useReducedMotion();
  // The scrolling announcement strip belongs to the homepage; inner pages start with the header.
  const onHome = usePathname() === '/';

  return (
    <>
      {onHome ? (
        <div className="tick" aria-label="Store announcements">
          <div className="tick-track">
            {[0, 1].map((copy) => (
              <span key={copy} aria-hidden={copy === 1 ? true : undefined}>
                {items.map((item) =>
                  item.strong ? (
                    <b key={item.text}>{item.text}</b>
                  ) : (
                    <span key={item.text}>{item.text}</span>
                  ),
                )}
              </span>
            ))}
          </div>
        </div>
      ) : null}
      <header className="hdr">
        <div className="wrap">
          <Link href="/" className="logo" aria-label={`${data.shopName}, home`}>
            <i aria-hidden="true">{logoMark(data.shopName)}</i>
            <span className="disp">{data.shopName}</span>
          </Link>
          <div className="hdr-mid">
            <HeaderSearch data={data} />
            <Link href="/orders/track" className="track-l">
              <TruckIcon />
              Track order
            </Link>
          </div>
          <div className="tools">
            <WishlistLink />
            <AccountLink />
            <CartBag />
            <button
              type="button"
              className="ib burger"
              aria-label={menu ? 'Close menu' : 'Open menu'}
              aria-expanded={menu}
              aria-controls="mobile-nav"
              onClick={() => {
                setMenu((m) => !m);
              }}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d={menu ? 'M5 5l14 14M19 5L5 19' : 'M3 7h18M3 12h18M3 17h12'} />
              </svg>
            </button>
          </div>
        </div>
        <nav className="subnav" aria-label="Primary">
          <div className="wrap">
            <Link href="/shop?sort=newest">
              New in <em>NEW</em>
            </Link>
            {data.categories.map((c) => (
              <Link key={c.slug} href={`/shop?category=${c.slug}`}>
                {c.name}
              </Link>
            ))}
            {data.whatsapp ? (
              <a href={data.whatsapp} className="wa" target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon />
                WhatsApp us
              </a>
            ) : null}
          </div>
        </nav>
        <AnimatePresence>
          {menu ? (
            <motion.nav
              id="mobile-nav"
              className="mnav is-open"
              aria-label="Mobile"
              initial={reduce ? false : { x: '100%' }}
              animate={{ x: 0 }}
              exit={reduce ? { opacity: 0 } : { x: '100%' }}
              transition={{ duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }}
              onClick={(e) => {
                // Following a link closes the menu.
                if ((e.target as HTMLElement).closest('a')) setMenu(false);
              }}
            >
              <Link href="/shop?sort=newest">New in</Link>
              {data.categories.slice(0, 5).map((c) => (
                <Link key={c.slug} href={`/shop?category=${c.slug}`}>
                  {c.name}
                </Link>
              ))}
              <Link href="/orders/track">Track order</Link>
              <MobileAccountLinks />
            </motion.nav>
          ) : null}
        </AnimatePresence>
      </header>
    </>
  );
}

function MobileAccountLinks() {
  const session = useCustomerSession();
  if (session.status === 'signedIn') {
    return (
      <>
        <Link href="/account">Account</Link>
        <Link href="/account/wishlist">Wishlist</Link>
      </>
    );
  }
  return (
    <>
      <Link href="/login">Log in</Link>
      <Link href="/signup">Create account</Link>
    </>
  );
}

function AccountLink() {
  const session = useCustomerSession();
  const signedIn = session.status === 'signedIn';
  return (
    <Link
      href={signedIn ? '/account' : '/login'}
      className="acct"
      aria-label={signedIn ? 'Your account' : 'Log in with Google or an email link'}
    >
      <UserIcon />
      <span className="t">{signedIn ? 'Account' : 'Log in'}</span>
    </Link>
  );
}

/** Heart link to the wishlist with the number saved; signed-out shoppers log in first. */
function WishlistLink() {
  const session = useCustomerSession();
  const { ids } = useWishlist();
  const signedIn = session.status === 'signedIn';
  const count = signedIn ? ids.length : 0;
  return (
    <Link
      href={signedIn ? '/account/wishlist' : '/login?returnTo=/account/wishlist'}
      className="acct wish"
      aria-label={
        count === 0
          ? 'Wishlist'
          : `Wishlist, ${count === 1 ? '1 saved jersey' : `${String(count)} saved jerseys`}`
      }
    >
      <HeartIcon filled={count > 0} />
      {count > 0 ? <b>{count > 99 ? '99+' : count}</b> : null}
    </Link>
  );
}

function CartBag() {
  const { cart } = useCart();
  const count = cart?.itemCount ?? 0;
  const reduce = useReducedMotion();
  return (
    <Link
      href="/cart"
      className="bag"
      aria-label={count === 1 ? 'Cart, 1 item' : `Cart, ${String(count)} items`}
    >
      <span className="t">Cart</span>
      <motion.b
        key={count}
        initial={reduce || count === 0 ? false : { y: -8, scale: 1.2 }}
        animate={{ y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 500, damping: 14 }}
      >
        {count}
      </motion.b>
    </Link>
  );
}

function HeaderSearch({ data }: { data: HeaderData }) {
  const router = useRouter();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  // "/" jumps to the search box, as the design's hint shows.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
      if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const suggestions = useMemo<Suggestion[]>(() => {
    const term = q.trim().toLowerCase();
    const teams = data.teams.map<Suggestion>((t) => ({
      id: `t-${t.slug}`,
      label: t.name,
      sub: t.leagueName ?? 'Team',
      type: 'Team',
      href: `/shop?team=${t.slug}`,
    }));
    const leagues = data.leagues.map<Suggestion>((l) => ({
      id: `l-${l.slug}`,
      label: l.name,
      sub: l.productCount === 1 ? '1 jersey' : `${String(l.productCount)} jerseys`,
      type: 'League',
      href: `/shop?league=${l.slug}`,
    }));
    const pool = [...teams, ...leagues];
    if (!term) return pool.slice(0, 5);
    const matches = pool.filter((s) => s.label.toLowerCase().includes(term)).slice(0, 5);
    return [
      ...matches,
      {
        id: 'search',
        label: `Search for “${q.trim()}”`,
        sub: 'All jerseys',
        type: 'Search',
        href: `/shop?q=${encodeURIComponent(q.trim().slice(0, 100))}`,
      },
    ];
  }, [q, data.teams, data.leagues]);

  const go = (href: string) => {
    setOpen(false);
    setActive(-1);
    router.push(href);
  };
  const showList = open && suggestions.length > 0;

  return (
    <form
      role="search"
      className="srch"
      onSubmit={(e) => {
        e.preventDefault();
        const chosen = active >= 0 ? suggestions[active] : undefined;
        const term = q.trim().slice(0, 100);
        go(chosen ? chosen.href : term ? `/shop?q=${encodeURIComponent(term)}` : '/shop');
      }}
    >
      <div className="srch-box">
        <SearchIcon />
        <label htmlFor="site-search" className="sr">
          Search teams, leagues and jerseys
        </label>
        <input
          ref={inputRef}
          id="site-search"
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${String(active)}` : undefined}
          autoComplete="off"
          maxLength={100}
          placeholder="Search team, league or player…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => {
            setOpen(true);
          }}
          onBlur={() => {
            setOpen(false);
            setActive(-1);
          }}
          onKeyDown={(e) => {
            const n = suggestions.length;
            if (e.key === 'ArrowDown' && n) {
              e.preventDefault();
              setOpen(true);
              setActive((a) => (a + 1) % n);
            } else if (e.key === 'ArrowUp' && n) {
              e.preventDefault();
              setActive((a) => (a - 1 + n) % n);
            } else if (e.key === 'Escape') {
              setOpen(false);
              setActive(-1);
            }
          }}
        />
        <kbd aria-hidden="true">/</kbd>
      </div>
      {showList ? (
        <ul className="sugg" id={listId} role="listbox" aria-label="Suggestions">
          {suggestions.map((s, i) => (
            <li key={s.id} role="none">
              <button
                type="button"
                role="option"
                id={`${listId}-${String(i)}`}
                aria-selected={i === active}
                className={cn('sg', i === active && 'is-act')}
                onMouseDown={(e) => {
                  e.preventDefault();
                  go(s.href);
                }}
              >
                <span className="ic">
                  {s.type === 'Search' ? (
                    <SearchIcon size={16} />
                  ) : (
                    s.label.slice(0, 3).toUpperCase()
                  )}
                </span>
                <span>
                  <strong>{s.label}</strong>
                  <small>{s.sub}</small>
                </span>
                <span className="ty">{s.type}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </form>
  );
}
