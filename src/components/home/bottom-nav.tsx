'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSyncExternalStore, type ReactNode } from 'react';

import { useCustomerSession } from '@/lib/auth/use-customer-session';
import { useCart } from '@/lib/cart/use-cart';
import { cn } from '@/lib/utils';

import {
  ArrowUpIcon,
  BagIcon,
  HomeIcon,
  SearchIcon,
  ShirtIcon,
  TagIcon,
  TruckIcon,
  UserIcon,
} from './icons';
import { logoMark } from './store-header';

/** How far the page must scroll before the desktop bar slides up (about the hero's first fold). */
export const SHOW_AFTER_PX = 420;

export interface BottomNavData {
  shopName: string;
  categories: { name: string; slug: string }[];
  /** The live offer ending soonest, if any: the phone bar shows "Offers" instead of "Track". */
  offer: { slug: string; title: string } | null;
}

/** Pages where the bars would get in the way of the main task. */
const HIDDEN_ON = ['/checkout'];

function subscribeScroll(onChange: () => void) {
  let frame = 0;
  const handler = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(onChange);
  };
  window.addEventListener('scroll', handler, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', handler);
  };
}

/** True once the page has scrolled past the first fold. Always false on the server. */
function useScrolledPast(px: number): boolean {
  return useSyncExternalStore(
    subscribeScroll,
    () => window.scrollY > px,
    () => false,
  );
}

/** Matches a link to the current page; `/shop` also matches its filtered views. */
function isCurrent(pathname: string, href: string): boolean {
  const path = href.split('?')[0] ?? href;
  return path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`);
}

/**
 * Bottom navigation (A-101).
 * - Phone (up to 720 px): an app-style tab bar that is always there.
 * - Larger screens: a floating bar that slides up once the visitor scrolls down past the first
 *   fold, with the main links, search and the cart.
 */
export function BottomNav({ data }: { data: BottomNavData }) {
  const pathname = usePathname();
  if (HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;
  return (
    <>
      <PhoneTabBar data={data} pathname={pathname} />
      <DesktopDock data={data} pathname={pathname} />
    </>
  );
}

function useCartCount() {
  const { cart } = useCart();
  return cart?.itemCount ?? 0;
}

function cartLabel(count: number) {
  return count === 1 ? 'Cart, 1 item' : `Cart, ${String(count)} items`;
}

function CountBadge({ count }: { count: number }) {
  const reduce = useReducedMotion();
  if (count === 0) return null;
  return (
    <motion.b
      key={count}
      className="bn-count"
      aria-hidden="true"
      initial={reduce ? false : { scale: 1.5 }}
      animate={{ scale: 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 14 }}
    >
      {count > 99 ? '99+' : count}
    </motion.b>
  );
}

function PhoneTabBar({ data, pathname }: { data: BottomNavData; pathname: string }) {
  const count = useCartCount();
  const session = useCustomerSession();
  const signedIn = session.status === 'signedIn';
  const reduce = useReducedMotion();

  const tabs: { href: string; label: string; icon: ReactNode; aria?: string; badge?: number }[] = [
    { href: '/', label: 'Home', icon: <HomeIcon /> },
    { href: '/shop', label: 'Shop', icon: <ShirtIcon /> },
    data.offer
      ? {
          href: `/offers/${data.offer.slug}`,
          label: 'Offers',
          icon: <TagIcon />,
          aria: `Offers: ${data.offer.title}`,
        }
      : { href: '/orders/track', label: 'Track', icon: <TruckIcon />, aria: 'Track order' },
    { href: '/cart', label: 'Cart', icon: <BagIcon />, aria: cartLabel(count), badge: count },
    signedIn
      ? { href: '/account', label: 'Account', icon: <UserIcon /> }
      : { href: '/login', label: 'Log in', icon: <UserIcon /> },
  ];

  return (
    <>
      {/* Keeps the footer clear of the fixed bar. */}
      <div className="bn-space" aria-hidden="true" />
      <nav className="bn" aria-label="Quick links">
        {tabs.map((tab) => {
          const current = isCurrent(pathname, tab.href);
          return (
            <Link
              key={tab.label}
              href={tab.href}
              className={cn('bn-tab', current && 'is-on')}
              aria-label={tab.aria}
              aria-current={current ? 'page' : undefined}
            >
              {current ? (
                <motion.span
                  layoutId={reduce ? undefined : 'bn-pill'}
                  className="bn-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  aria-hidden="true"
                />
              ) : null}
              <span className="bn-ic">
                {tab.icon}
                {tab.badge !== undefined ? <CountBadge count={tab.badge} /> : null}
              </span>
              <span className="bn-t">{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}

function focusSearch() {
  const input = document.getElementById('site-search');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  // Focus without a second jump; the header is sticky, so the field is already on screen.
  input?.focus({ preventScroll: true });
}

function DesktopDock({ data, pathname }: { data: BottomNavData; pathname: string }) {
  const show = useScrolledPast(SHOW_AFTER_PX);
  const count = useCartCount();
  const reduce = useReducedMotion();

  const links = [
    { href: '/shop?sort=newest', label: 'New in' },
    ...data.categories
      .slice(0, 4)
      .map((c) => ({ href: `/shop?category=${c.slug}`, label: c.name })),
    ...(data.offer ? [{ href: `/offers/${data.offer.slug}`, label: 'Offers', hot: true }] : []),
  ];

  return (
    <AnimatePresence>
      {show ? (
        <motion.nav
          className="dock"
          aria-label="Quick links"
          initial={reduce ? { opacity: 0 } : { y: 96, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduce ? { opacity: 0 } : { y: 96, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 30 }}
        >
          <button
            type="button"
            className="dock-top"
            aria-label="Back to top"
            onClick={() => {
              const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
              window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
            }}
          >
            <i aria-hidden="true">{logoMark(data.shopName)}</i>
            <ArrowUpIcon />
          </button>
          <div className="dock-links">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn('dock-l', 'hot' in link && link.hot && 'is-hot')}
                aria-current={link.href === pathname ? 'page' : undefined}
              >
                {link.label}
              </Link>
            ))}
          </div>
          <Link href="/orders/track" className="dock-ib" aria-label="Track order">
            <TruckIcon />
          </Link>
          <button type="button" className="dock-ib" aria-label="Search" onClick={focusSearch}>
            <SearchIcon size={20} />
          </button>
          <Link href="/cart" className="dock-cart" aria-label={cartLabel(count)}>
            <BagIcon />
            <span>Cart</span>
            <b>{count}</b>
          </Link>
        </motion.nav>
      ) : null}
    </AnimatePresence>
  );
}
