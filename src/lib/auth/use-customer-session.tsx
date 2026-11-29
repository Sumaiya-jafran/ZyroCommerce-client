'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { browserApi } from '@/lib/api/browser';

export interface CustomerUser {
  id: string;
  name: string;
  email: string | null;
}

export type CustomerSession =
  | { status: 'loading'; user: null }
  | { status: 'signedIn'; user: CustomerUser }
  | { status: 'signedOut'; user: null }
  | { status: 'error'; user: null };

type SessionContextValue = CustomerSession & {
  /** Loads the session again, e.g. after signing in or out. */
  reload: () => void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

/**
 * Holds the signed-in customer for the whole storefront, loaded in the browser (decisions.md
 * A-39). The API client refreshes an expired access token on its own, so a 401 here means the
 * shopper is signed out.
 */
export function CustomerSessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CustomerSession>({ status: 'loading', user: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    browserApi
      .GET('/auth/session')
      .then(({ data, response }) => {
        if (cancelled) return;
        if (data?.user) setState({ status: 'signedIn', user: data.user });
        else if (data || response.status === 401) setState({ status: 'signedOut', user: null });
        else setState({ status: 'error', user: null });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error', user: null });
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  const reload = useCallback(() => {
    setVersion((v) => v + 1);
  }, []);
  const value = useMemo(() => ({ ...state, reload }), [state, reload]);
  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useCustomerSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useCustomerSession must be used inside CustomerSessionProvider');
  return value;
}
