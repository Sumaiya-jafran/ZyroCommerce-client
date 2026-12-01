'use client';

import { useCallback, useEffect, useState } from 'react';

import { readOrderLink, rememberOrderLink } from '@/components/cart/order-link';
import { browserApi } from '@/lib/api/browser';
import { takeFragmentParams, TOKEN_PATTERN } from '@/lib/auth/fragment';
import { apiMessage, GENERIC_ERROR } from '@/lib/auth/messages';
import { whatsappHref } from '@/lib/catalog/delivery';
import type { OrderView } from '@/lib/cart/types';

export type LookupState =
  | { status: 'checking' }
  | { status: 'form' }
  | { status: 'loading' }
  | { status: 'found'; order: OrderView };

type Body = { token: string } | { orderNumber: string; phone: string };

/**
 * Finds a guest order: from the secret link (in the URL fragment, which never reaches a server,
 * or kept for this tab after checkout), or by order number and phone. Also fetches the shop's
 * WhatsApp number for the help links.
 */
export function useOrderLookup() {
  const [state, setState] = useState<LookupState>({ status: 'checking' });
  const [error, setError] = useState<string | null>(null);
  const [whatsappNumber, setWhatsappNumber] = useState<string | null>(null);

  const lookup = useCallback(async (body: Body) => {
    setError(null);
    setState({ status: 'loading' });
    try {
      const { data, error: apiError } = await browserApi.POST('/orders/lookup', { body });
      if (data) {
        if ('token' in body) rememberOrderLink(body.token);
        setState({ status: 'found', order: data });
        return;
      }
      setError(apiMessage(apiError));
    } catch {
      setError(GENERIC_ERROR);
    }
    setState({ status: 'form' });
  }, []);

  // Reading the fragment and tab storage is only possible in the browser, after the first render.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const token = takeFragmentParams().get('t') ?? readOrderLink();
    if (token && TOKEN_PATTERN.test(token)) void lookup({ token });
    else setState({ status: 'form' });
    void browserApi
      .GET('/shop/info')
      .then(({ data }) => {
        setWhatsappNumber(data?.whatsappNumber ?? null);
      })
      .catch(() => undefined);
  }, [lookup]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const whatsappFor = (message: string) => whatsappHref(whatsappNumber, message);
  return { state, error, lookup, whatsappFor };
}

/** "017•••••312": enough to recognise the number without showing it whole. */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '').replace(/^880/, '0');
  if (digits.length < 7) return phone;
  return `${digits.slice(0, 3)}${'•'.repeat(digits.length - 6)}${digits.slice(-3)}`;
}
