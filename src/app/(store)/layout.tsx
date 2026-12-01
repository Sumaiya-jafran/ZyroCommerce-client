import type { Viewport } from 'next';
import { Anton, Big_Shoulders, Manrope } from 'next/font/google';

import { MotionProvider } from '@/components/home/motion-provider';
import { ToastProvider } from '@/components/home/toast';
import { CartProvider } from '@/lib/cart/use-cart';
import { WishlistProvider } from '@/lib/wishlist/use-wishlist';

import './twelfth.css';
import './twelfth-pages.css';

// Fonts from the homepage design, served from this site by next/font (no requests to Google).
const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope', display: 'swap' });
const shoulders = Big_Shoulders({
  subsets: ['latin'],
  weight: ['600', '800', '900'],
  variable: '--font-shoulders',
  display: 'swap',
});
const anton = Anton({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-anton',
  display: 'swap',
});

/** Lets the phone tab bar pad itself clear of the home indicator (env(safe-area-inset-bottom)). */
export const viewport: Viewport = { viewportFit: 'cover' };

/**
 * Storefront pages share the theme, fonts, cart, wishlist and toasts; admin pages have their own layout.
 * The header and footer come from the route groups: (main) has the full shop header and footer,
 * (checkout) a slim secure-checkout bar, and (auth) none (the design's log in and sign up pages).
 */
export default function StoreLayout({ children }: LayoutProps<'/'>) {
  return (
    <CartProvider>
      <WishlistProvider>
        <MotionProvider>
          <ToastProvider>
            <div
              className={`tw ${manrope.variable} ${shoulders.variable} ${anton.variable} flex min-h-full flex-1 flex-col`}
            >
              {children}
            </div>
          </ToastProvider>
        </MotionProvider>
      </WishlistProvider>
    </CartProvider>
  );
}
