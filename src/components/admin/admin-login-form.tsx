'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { browserApi } from '@/lib/api/browser';
import { codeOf, messageFor } from '@/lib/auth/messages';

/**
 * Admin and staff sign-in. With two-step sign-in on, a second step asks for the code from the
 * authenticator app or a backup code (A-110). An admin who still has to set it up goes to the
 * Security page first.
 */
export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const { data, error: apiError } = await browserApi.POST('/admin/auth/login', {
        body: { email, password },
      });
      if (!data) {
        setError(messageFor(codeOf(apiError)));
        setPending(false);
        return;
      }
      if (data.status === 'two_factor_required') {
        setChallenge(data.challenge);
        setPassword('');
        setPending(false);
        return;
      }
      router.replace(data.twoFactorSetupRequired ? '/admin/security' : '/admin');
    } catch {
      setError(messageFor('NETWORK'));
      setPending(false);
    }
  }

  async function onCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!challenge) return;
    setPending(true);
    setError(null);
    try {
      const { error: apiError } = await browserApi.POST('/admin/auth/login/two-factor', {
        body: { challenge, code: code.trim() },
      });
      if (apiError) {
        const errorCode = codeOf(apiError);
        setError(messageFor(errorCode));
        if (errorCode === 'TWO_FACTOR_CHALLENGE_INVALID') {
          setChallenge(null);
          setCode('');
        }
        setPending(false);
        return;
      }
      router.replace('/admin');
    } catch {
      setError(messageFor('NETWORK'));
      setPending(false);
    }
  }

  if (challenge) {
    return (
      <form onSubmit={onCode} className="flex flex-col gap-4">
        {error ? <FormMessage tone="error">{error}</FormMessage> : null}
        <div className="flex flex-col gap-2">
          <Label htmlFor="admin-code">Code from your authenticator app</Label>
          <Input
            id="admin-code"
            autoComplete="one-time-code"
            inputMode="numeric"
            autoFocus
            required
            maxLength={20}
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
            }}
            aria-describedby="admin-code-help"
          />
          <p id="admin-code-help" className="text-muted-foreground text-sm">
            Open the app on your phone and type the 6-digit code for ZyroCommerce. Lost your phone?
            Type one of your backup codes instead.
          </p>
        </div>
        <Button type="submit" size="lg" disabled={pending || code.trim().length < 6}>
          {pending ? 'Checking…' : 'Sign in'}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setChallenge(null);
            setCode('');
            setError(null);
          }}
        >
          Use a different account
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="admin-email">Email</Label>
        <Input
          id="admin-email"
          type="email"
          autoComplete="username"
          required
          maxLength={254}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
          }}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="admin-password">Password</Label>
        <Input
          id="admin-password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={256}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
          }}
        />
      </div>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? 'Signing in…' : 'Sign in'}
      </Button>
      <Link
        href="/admin/forgot-password"
        className="text-muted-foreground text-sm underline-offset-4 hover:underline"
      >
        Forgot your password?
      </Link>
    </form>
  );
}
