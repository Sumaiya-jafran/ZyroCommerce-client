'use client';

import { motion, useReducedMotion } from 'framer-motion';

import { HeartIcon } from '@/components/home/icons';
import { useToast } from '@/components/home/toast';
import { cn } from '@/lib/utils';
import { useWishlist } from '@/lib/wishlist/use-wishlist';

/**
 * Heart toggle that saves a product to the wishlist (R2-4). Signed-out shoppers are sent to log
 * in. `variant="card"` sits on a product photo; `variant="inline"` is a labelled button for the
 * product page.
 */
export function WishlistButton({
  productId,
  productName,
  variant = 'card',
  className,
}: {
  productId: string;
  productName: string;
  variant?: 'card' | 'inline';
  className?: string;
}) {
  const wishlist = useWishlist();
  const toast = useToast();
  const reduce = useReducedMotion();
  const saved = wishlist.isSaved(productId);
  // The card button keeps one name and reports its state with aria-pressed; the inline button
  // says its state in its own text.
  const label = `Save ${productName} to your wishlist`;

  async function onClick() {
    const result = await wishlist.toggle(productId);
    if (result.ok) toast(result.saved ? 'Saved to your wishlist' : 'Removed from your wishlist');
    else if (!('signIn' in result)) toast(result.message);
  }

  return (
    <button
      type="button"
      className={cn('wl-btn', `wl-${variant}`, saved && 'is-saved', className)}
      aria-pressed={variant === 'card' ? saved : undefined}
      aria-label={variant === 'card' ? label : undefined}
      title={variant === 'card' ? (saved ? 'Saved to your wishlist' : label) : undefined}
      onClick={() => void onClick()}
    >
      <motion.span
        key={saved ? 'on' : 'off'}
        className="wl-ic"
        initial={reduce ? false : { scale: saved ? 0.6 : 1 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 520, damping: 14 }}
      >
        <HeartIcon size={variant === 'card' ? 18 : 20} filled={saved} />
      </motion.span>
      {variant === 'inline' ? (
        <span>{saved ? 'Saved to wishlist' : 'Save to wishlist'}</span>
      ) : null}
    </button>
  );
}
