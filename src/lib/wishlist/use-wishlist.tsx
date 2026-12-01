'use client';

import { useRouter } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { browserApi } from '@/lib/api/browser';
import { apiMessage, GENERIC_ERROR } from '@/lib/auth/messages';
import { useCustomerSession } from '@/lib/auth/use-customer-session';

type ToggleResult =
  | { ok: true; saved: boolean }
  | { ok: false; message: string }
  | { ok: false; signIn: true };

interface WishlistContextValue {
  /** Ids of saved products, newest first. Empty while loading or signed out. */
  ids: readonly string[];
  status: 'loading' | 'signedOut' | 'ready' | 'error';
  isSaved: (productId: string) => boolean;
  /**
   * Saves or removes a product. Signed-out shoppers are sent to log in and come back to this
   * page. The heart changes at once and goes back if the API refuses.
   */
  toggle: (productId: string) => Promise<ToggleResult>;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

/**
 * The signed-in customer's saved products, for every heart button on the storefront (R2-4,
 * FR-R2-14). Only ids are kept here; the wishlist page loads the full list itself.
 */
export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const session = useCustomerSession();
  const router = useRouter();
  // Saved ids for one signed-in customer; ignored once someone else (or nobody) is signed in.
  const [loaded, setLoaded] = useState<{ userId: string; ids: readonly string[] } | null>(null);
  const [failedFor, setFailedFor] = useState<string | null>(null);
  // Products with a request in flight, so a double tap does not send two opposite requests.
  const pending = useRef(new Set<string>());
  const userId = session.status === 'signedIn' ? session.user.id : null;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    browserApi
      .GET('/account/wishlist/ids')
      .then(({ data }) => {
        if (cancelled) return;
        if (data) setLoaded({ userId, ids: data.productIds });
        else setFailedFor(userId);
      })
      .catch(() => {
        if (!cancelled) setFailedFor(userId);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const ready = userId !== null && loaded?.userId === userId;
  const ids = useMemo(() => (ready ? loaded.ids : []), [ready, loaded]);
  const status: WishlistContextValue['status'] =
    session.status === 'signedOut'
      ? 'signedOut'
      : session.status === 'error'
        ? 'error'
        : ready
          ? 'ready'
          : userId !== null && failedFor === userId
            ? 'error'
            : 'loading';
  const setIds = useCallback(
    (next: readonly string[]) => {
      if (userId) setLoaded({ userId, ids: next });
    },
    [userId],
  );

  const idSet = useMemo(() => new Set(ids), [ids]);
  const isSaved = useCallback((productId: string) => idSet.has(productId), [idSet]);

  const toggle = useCallback(
    async (productId: string): Promise<ToggleResult> => {
      if (session.status !== 'signedIn') {
        // Read at tap time: usePathname here would hold up prerendering of every store page.
        const here = window.location.pathname + window.location.search;
        router.push(`/login?returnTo=${encodeURIComponent(here)}`);
        return { ok: false, signIn: true };
      }
      if (pending.current.has(productId)) return { ok: true, saved: idSet.has(productId) };
      pending.current.add(productId);
      const wasSaved = idSet.has(productId);
      const before = ids;
      setIds(wasSaved ? ids.filter((id) => id !== productId) : [productId, ...ids]);
      try {
        const params = { params: { path: { productId } } };
        const { data, error } = wasSaved
          ? await browserApi.DELETE('/account/wishlist/{productId}', params)
          : await browserApi.PUT('/account/wishlist/{productId}', params);
        if (data) {
          setIds(data.productIds);
          return { ok: true, saved: !wasSaved };
        }
        setIds(before);
        return { ok: false, message: apiMessage(error) };
      } catch {
        setIds(before);
        return { ok: false, message: GENERIC_ERROR };
      } finally {
        pending.current.delete(productId);
      }
    },
    [session.status, router, ids, idSet, setIds],
  );

  const value = useMemo<WishlistContextValue>(
    () => ({ ids, status, isSaved, toggle }),
    [ids, status, isSaved, toggle],
  );
  return <WishlistContext value={value}>{children}</WishlistContext>;
}

export function useWishlist(): WishlistContextValue {
  const value = useContext(WishlistContext);
  if (!value) throw new Error('useWishlist must be used inside WishlistProvider');
  return value;
}
