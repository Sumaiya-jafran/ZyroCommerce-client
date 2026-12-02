'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useId, useState } from 'react';

import { browserApi } from '@/lib/api/browser';
import { takeFragmentParams, TOKEN_PATTERN } from '@/lib/auth/fragment';
import { codeOf, messageFor } from '@/lib/auth/messages';
import { CUSTOMER_PASSWORD_MIN, EMAIL_PATTERN, newPasswordProblem } from '@/lib/auth/password';

import { PasswordField } from './password-field';

/**
 * Asks for a reset link (A-111). This is the only customer sign-in step that sends an email,
 * and also how a Google or older email-link account adds a password. The answer never says
 * whether the address has an account.
 */
export function CustomerForgotPasswordForm() {
  const params = useSearchParams();
  const id = useId();
  const [email, setEmail] = useState(() => params.get('email')?.slice(0, 254) ?? '');
  const [invalid, setInvalid] = useState(false);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = email.trim();
    if (!EMAIL_PATTERN.test(address)) {
      setInvalid(true);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const { error: apiError } = await browserApi.POST('/auth/password/forgot', {
        body: { email: address },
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
      <div className="inbox" role="status">
        <strong className="disp" style={{ fontSize: 32 }}>
          Check your inbox
        </strong>
        <span style={{ lineHeight: 1.55 }}>
          If <strong>{email.trim()}</strong> has an account, we sent it a link to choose a new
          password. The link works once and expires in 30 minutes.
        </span>
        <span className="small">Can’t find it? Check spam or promotions.</span>
        <Link href="/login" className="linkbtn" style={{ alignSelf: 'flex-start' }}>
          Back to log in
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => void onSubmit(e)}
      noValidate
      style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
    >
      {error ? (
        <div className="notice warn" role="alert">
          <div>{error}</div>
        </div>
      ) : null}
      <label className="fld2">
        Email address
        <input
          type="email"
          name="email"
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          maxLength={254}
          placeholder="you@example.com"
          value={email}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${id}-email` : undefined}
          onChange={(e) => {
            setEmail(e.target.value);
            setInvalid(false);
          }}
        />
        {invalid ? (
          <span className="em" id={`${id}-email`} role="alert">
            Enter a valid email address.
          </span>
        ) : null}
      </label>
      <button type="submit" className="btn" style={{ justifyContent: 'center' }} disabled={pending}>
        {pending ? <span className="spin" aria-hidden="true" /> : null}
        {pending ? 'Sending…' : 'Email me a reset link'}
      </button>
      <Link href="/login" className="linkbtn" style={{ alignSelf: 'flex-start' }}>
        Back to log in
      </Link>
    </form>
  );
}

/** The reset link opens this form. The token is read from the URL fragment and then removed. */
export function CustomerResetPasswordForm() {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fieldError, setFieldError] = useState<{ password?: string; confirm?: string }>({});
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const value = takeFragmentParams().get('token') ?? '';
    // Reading the fragment is only possible in the browser, after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToken(TOKEN_PATTERN.test(value) ? value : null);
  }, []);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    const problem = newPasswordProblem(password);
    if (problem) {
      setFieldError({ password: problem });
      return;
    }
    if (password !== confirm) {
      setFieldError({ confirm: 'The two passwords do not match.' });
      return;
    }
    setPending(true);
    setError(null);
    try {
      const { error: apiError } = await browserApi.POST('/auth/password/reset', {
        body: { token, password },
      });
      if (apiError) setError(messageFor(codeOf(apiError)));
      else setDone(true);
    } catch {
      setError(messageFor('NETWORK'));
    } finally {
      setPending(false);
    }
  }

  if (token === undefined) return null;
  if (token === null) {
    return (
      <>
        <div className="notice warn" role="alert">
          <div>{messageFor('RESET_LINK_INVALID')}</div>
        </div>
        <Link href="/forgot-password" className="btn" style={{ justifyContent: 'center' }}>
          Ask for a new link
        </Link>
      </>
    );
  }
  if (done) {
    return (
      <>
        <div className="notice info" role="status">
          <div>Your password is set. For your security we signed you out on every device.</div>
        </div>
        <Link href="/login" className="btn" style={{ justifyContent: 'center' }}>
          Log in
        </Link>
      </>
    );
  }

  return (
    <form
      onSubmit={(e) => void onSubmit(e)}
      noValidate
      style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
    >
      {error ? (
        <div className="notice warn" role="alert">
          <div>
            {error}{' '}
            {error === messageFor('RESET_LINK_INVALID') ? (
              <Link href="/forgot-password">Ask for a new link</Link>
            ) : null}
          </div>
        </div>
      ) : null}
      <PasswordField
        label="New password"
        value={password}
        autoComplete="new-password"
        hint={`At least ${String(CUSTOMER_PASSWORD_MIN)} characters.`}
        error={fieldError.password ?? null}
        onChange={(v) => {
          setPassword(v);
          setFieldError({});
        }}
      />
      <PasswordField
        label="Repeat the new password"
        name="confirm"
        value={confirm}
        autoComplete="new-password"
        error={fieldError.confirm ?? null}
        onChange={(v) => {
          setConfirm(v);
          setFieldError({});
        }}
      />
      <button type="submit" className="btn" style={{ justifyContent: 'center' }} disabled={pending}>
        {pending ? <span className="spin" aria-hidden="true" /> : null}
        {pending ? 'Saving…' : 'Set new password'}
      </button>
    </form>
  );
}
