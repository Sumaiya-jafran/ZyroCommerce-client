'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiUrl, browserApi } from '@/lib/api/browser';
import { codeOf, messageFor } from '@/lib/auth/messages';
import { safeReturnTo } from '@/lib/auth/return-to';

import { FormMessage } from './form-message';

export function LoginForm() {
  const params = useSearchParams();
  const returnTo = safeReturnTo(params.get('returnTo'));
  const redirectError = messageFor(params.get('error'));

  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const { error: apiError } = await browserApi.POST('/auth/email/start', {
        body: { email, returnTo },
      });
      if (apiError) setError(messageFor(codeOf(apiError)));
      else setSentTo(email.trim());
    } catch {
      setError(messageFor('NETWORK'));
    } finally {
      setPending(false);
    }
  }

  if (sentTo) {
    return (
      <FormMessage tone="success">
        Check your inbox at <strong>{sentTo}</strong>. The sign-in link works once and expires in 15
        minutes.
      </FormMessage>
    );
  }

  const googleHref = apiUrl(`/auth/google/start?${new URLSearchParams({ returnTo }).toString()}`);

  return (
    <>
      {(error ?? redirectError) ? (
        <FormMessage tone="error">{error ?? redirectError}</FormMessage>
      ) : null}
      <Button asChild variant="outline" size="lg" className="w-full">
        <a href={googleHref}>Continue with Google</a>
      </Button>
      <div className="text-muted-foreground flex items-center gap-3 text-xs uppercase">
        <span className="bg-border h-px flex-1" />
        or
        <span className="bg-border h-px flex-1" />
      </div>
      <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate={false}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
            }}
          />
        </div>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? 'Sending…' : 'Email me a sign-in link'}
        </Button>
      </form>
    </>
  );
}
