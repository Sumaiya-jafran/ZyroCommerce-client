'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useId, useState } from 'react';

import { apiUrl, browserApi } from '@/lib/api/browser';
import { codeOf, messageFor } from '@/lib/auth/messages';
import { CUSTOMER_PASSWORD_MIN, EMAIL_PATTERN, newPasswordProblem } from '@/lib/auth/password';
import { safeReturnTo } from '@/lib/auth/return-to';
import { useCustomerSession } from '@/lib/auth/use-customer-session';

import { PasswordField } from './password-field';

type Mode = 'login' | 'signup';

/** Log in: Google, or email and password (decisions.md A-111). */
export function LoginForm() {
  return <PasswordAuth mode="login" />;
}

/**
 * Sign up: Google, or name, email and password. The account is created and signed in at once;
 * no email is sent (A-111). Phone and address are still collected at checkout (A-104).
 */
export function SignupForm() {
  return <PasswordAuth mode="signup" />;
}

interface FieldErrors {
  name?: string;
  email?: string;
  password?: string;
  agree?: string;
}

function PasswordAuth({ mode }: { mode: Mode }) {
  const params = useSearchParams();
  const router = useRouter();
  const { reload } = useCustomerSession();
  const returnTo = safeReturnTo(params.get('returnTo'));
  const redirectError = messageFor(params.get('error'));
  const id = useId();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agree, setAgree] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ text: string; code?: string } | null>(null);

  function validate(): FieldErrors {
    const errors: FieldErrors = {};
    if (mode === 'signup' && name.trim().length === 0) errors.name = 'Enter your name.';
    if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address.';
    if (mode === 'signup') {
      const problem = newPasswordProblem(password);
      if (problem) errors.password = problem;
      if (!agree) errors.agree = 'Please accept the terms to continue.';
    } else if (password.length === 0) {
      errors.password = 'Enter your password.';
    }
    return errors;
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setPending(true);
    setError(null);
    try {
      const { error: apiError } =
        mode === 'signup'
          ? await browserApi.POST('/auth/register', {
              body: { name: name.trim(), email: email.trim(), password },
            })
          : await browserApi.POST('/auth/login', { body: { email: email.trim(), password } });
      if (apiError) {
        const code = codeOf(apiError);
        setError({ text: messageFor(code) ?? '', ...(code ? { code } : {}) });
        setPending(false);
        return;
      }
      reload();
      router.replace(returnTo);
    } catch {
      setError({ text: messageFor('NETWORK') ?? '' });
      setPending(false);
    }
  }

  const googleHref = apiUrl(`/auth/google/start?${new URLSearchParams({ returnTo }).toString()}`);
  const shown = error?.text ?? redirectError;
  const forgotHref = `/forgot-password${email.trim() ? `?${new URLSearchParams({ email: email.trim() }).toString()}` : ''}`;

  return (
    <>
      {shown ? (
        <div className="notice warn" role="alert">
          <div>
            {shown}
            {error?.code === 'EMAIL_TAKEN' ? (
              <>
                {' '}
                <Link href={`/login?${new URLSearchParams({ returnTo }).toString()}`}>
                  Log in
                </Link>{' '}
                or <Link href={forgotHref}>set a new password</Link>.
              </>
            ) : null}
          </div>
        </div>
      ) : null}
      <a href={googleHref} className="gbtn">
        <GoogleMark />
        {mode === 'signup' ? 'Sign up with Google' : 'Continue with Google'}
      </a>
      <div className="or">{mode === 'signup' ? 'or with email' : 'or'}</div>
      <form
        onSubmit={(e) => void onSubmit(e)}
        noValidate
        style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
      >
        {mode === 'signup' ? (
          <label className="fld2">
            Your name
            <input
              type="text"
              name="name"
              autoComplete="name"
              maxLength={120}
              value={name}
              aria-invalid={fieldErrors.name ? true : undefined}
              aria-describedby={fieldErrors.name ? `${id}-name` : undefined}
              onChange={(e) => {
                setName(e.target.value);
                setFieldErrors({ ...fieldErrors, name: undefined });
              }}
            />
            {fieldErrors.name ? (
              <span className="em" id={`${id}-name`} role="alert">
                {fieldErrors.name}
              </span>
            ) : null}
          </label>
        ) : null}
        <label className="fld2">
          Email address
          <input
            type="email"
            name="email"
            autoComplete={mode === 'signup' ? 'email' : 'username'}
            inputMode="email"
            autoCapitalize="none"
            maxLength={254}
            placeholder="you@example.com"
            value={email}
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={fieldErrors.email ? `${id}-email` : undefined}
            onChange={(e) => {
              setEmail(e.target.value);
              setFieldErrors({ ...fieldErrors, email: undefined });
            }}
          />
          {fieldErrors.email ? (
            <span className="em" id={`${id}-email`} role="alert">
              {fieldErrors.email}
            </span>
          ) : null}
        </label>
        <PasswordField
          label="Password"
          value={password}
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          error={fieldErrors.password ?? null}
          {...(mode === 'signup'
            ? { hint: `At least ${String(CUSTOMER_PASSWORD_MIN)} characters.` }
            : {})}
          onChange={(value) => {
            setPassword(value);
            setFieldErrors({ ...fieldErrors, password: undefined });
          }}
        />
        {mode === 'login' ? (
          <Link href={forgotHref} className="linkbtn" style={{ alignSelf: 'flex-start' }}>
            Forgot password?
          </Link>
        ) : (
          <>
            <label className="chk2">
              <input
                type="checkbox"
                checked={agree}
                aria-invalid={fieldErrors.agree ? true : undefined}
                onChange={() => {
                  setAgree(!agree);
                  setFieldErrors({ ...fieldErrors, agree: undefined });
                }}
              />
              <span>
                I agree to the <Link href="/policies/terms">terms</Link> and{' '}
                <Link href="/policies/privacy">privacy policy</Link>.
              </span>
            </label>
            {fieldErrors.agree ? (
              <span
                className="em"
                role="alert"
                style={{ color: '#B3261E', fontWeight: 700, fontSize: 13 }}
              >
                {fieldErrors.agree}
              </span>
            ) : null}
          </>
        )}
        <button
          type="submit"
          className="btn"
          style={{ justifyContent: 'center' }}
          disabled={pending}
        >
          {pending ? <span className="spin" aria-hidden="true" /> : null}
          {mode === 'signup'
            ? pending
              ? 'Creating account…'
              : 'Create account'
            : pending
              ? 'Logging in…'
              : 'Log in'}
        </button>
      </form>
      {mode === 'login' ? (
        <>
          <p className="small" style={{ lineHeight: 1.55 }}>
            Signed up with Google or an email link before? Continue with Google, or use{' '}
            <Link href={forgotHref} style={{ fontWeight: 800 }}>
              Forgot password
            </Link>{' '}
            to set a password. Shop admin or staff?{' '}
            <Link href="/admin/login" style={{ fontWeight: 800 }}>
              Log in to the admin
            </Link>
            .
          </p>
          <div className="notice info">
            <div>
              <strong>Just want to order?</strong> You don’t need an account.{' '}
              <Link href="/shop" style={{ fontWeight: 800 }}>
                Check out as a guest
              </Link>{' '}
              and track with your order number.
            </div>
          </div>
        </>
      ) : null}
    </>
  );
}

export function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M45 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.7-2.1 5-4.5 6.6v5.5h7.3c4.3-3.9 6.4-9.7 6.4-16.1z"
      />
      <path
        fill="#34A853"
        d="M24 46c6.1 0 11.2-2 14.9-5.4l-7.3-5.5c-2 1.4-4.6 2.2-7.6 2.2-5.9 0-10.8-4-12.6-9.3H3.9v5.8C7.6 41.1 15.2 46 24 46z"
      />
      <path
        fill="#FBBC05"
        d="M11.4 28c-.4-1.4-.7-2.8-.7-4.3s.3-2.9.7-4.3v-5.8H3.9C2.4 16.6 1.5 20.2 1.5 24s.9 7.4 2.4 10.4l7.5-6.4z"
      />
      <path
        fill="#EA4335"
        d="M24 10.9c3.3 0 6.3 1.1 8.6 3.4l6.5-6.5C35.2 4.2 30.1 2 24 2 15.2 2 7.6 6.9 3.9 13.6l7.5 5.8c1.8-5.3 6.7-8.5 12.6-8.5z"
      />
    </svg>
  );
}
