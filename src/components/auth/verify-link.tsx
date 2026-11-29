'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import { takeFragmentParams, TOKEN_PATTERN } from '@/lib/auth/fragment';
import { codeOf, messageFor } from '@/lib/auth/messages';
import { safeReturnTo } from '@/lib/auth/return-to';
import { useCustomerSession } from '@/lib/auth/use-customer-session';

import { FormMessage } from './form-message';

type LinkState =
  | { status: 'reading' }
  | { status: 'ready'; token: string; returnTo: string }
  | { status: 'missing' };

/**
 * The sign-in link opens this page. The person presses the button to use the token, so an email
 * scanner that opens links cannot use it up first.
 */
export function VerifyLink() {
  const router = useRouter();
  const { reload } = useCustomerSession();
  const [link, setLink] = useState<LinkState>({ status: 'reading' });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = takeFragmentParams();
    const token = params.get('token') ?? '';
    // Reading the fragment is only possible in the browser, after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLink(
      TOKEN_PATTERN.test(token)
        ? { status: 'ready', token, returnTo: safeReturnTo(params.get('returnTo')) }
        : { status: 'missing' },
    );
  }, []);

  async function signIn() {
    if (link.status !== 'ready') return;
    setPending(true);
    setError(null);
    try {
      const { error: apiError } = await browserApi.POST('/auth/email/verify', {
        body: { token: link.token },
      });
      if (apiError) {
        setError(messageFor(codeOf(apiError)));
        setPending(false);
        return;
      }
      reload();
      router.replace(link.returnTo);
    } catch {
      setError(messageFor('NETWORK'));
      setPending(false);
    }
  }

  if (link.status === 'reading') return null;
  if (link.status === 'missing') {
    return (
      <>
        <FormMessage tone="error">{messageFor('LINK_INVALID')}</FormMessage>
        <Button asChild variant="outline">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </>
    );
  }
  return (
    <>
      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      <Button size="lg" onClick={() => void signIn()} disabled={pending}>
        {pending ? 'Signing in…' : 'Sign in'}
      </Button>
      {error ? (
        <Button asChild variant="ghost">
          <Link href="/login">Ask for a new link</Link>
        </Button>
      ) : null}
    </>
  );
}
