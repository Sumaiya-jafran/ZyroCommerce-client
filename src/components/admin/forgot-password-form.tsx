'use client';

import Link from 'next/link';
import { useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { browserApi } from '@/lib/api/browser';
import { codeOf, messageFor } from '@/lib/auth/messages';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const { error: apiError } = await browserApi.POST('/admin/auth/password/forgot', {
        body: { email },
      });
      if (apiError) setError(messageFor(codeOf(apiError)));
      else setSent(true);
    } catch {
      setError(messageFor('NETWORK'));
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <>
        <FormMessage tone="success">
          If that address belongs to an admin or staff account, a reset link is on its way. It
          expires in 30 minutes.
        </FormMessage>
        <Link href="/admin/login" className="text-sm underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="forgot-email">Email</Label>
        <Input
          id="forgot-email"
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
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? 'Sending…' : 'Email me a reset link'}
      </Button>
    </form>
  );
}
