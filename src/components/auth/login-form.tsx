'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';

import { useToast } from '@/components/home/toast';
import { apiUrl, browserApi } from '@/lib/api/browser';
import { codeOf, messageFor } from '@/lib/auth/messages';
import { safeReturnTo } from '@/lib/auth/return-to';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RESEND_SECONDS = 30;

/** "rahim@example.com" becomes "r••••@example.com" so the address is not shown in full. */
export function maskEmail(email: string): string {
  return email.replace(
    /^(.)(.*)(@.*)$/,
    (_m, first: string, rest: string, domain: string) =>
      first + '•'.repeat(Math.min(6, rest.length)) + domain,
  );
}

type Mode = 'login' | 'signup';

const COPY = {
  login: {
    google: 'Continue with Google',
    or: 'or',
    submit: 'Email me a login link',
    linkKind: 'login',
  },
  signup: {
    google: 'Sign up with Google',
    or: 'or with email',
    submit: 'Create account',
    linkKind: 'sign-up',
  },
} as const;

/** Log in: Google or a one-time email link. No password (PRD FR-20). */
export function LoginForm() {
  return <EmailLinkAuth mode="login" />;
}

/**
 * Sign up uses the same email link as log in: the API creates the customer when the link is
 * opened. Only the email is asked for (no name or phone), so the API contract stays as it is.
 */
export function SignupForm() {
  return <EmailLinkAuth mode="signup" />;
}

function EmailLinkAuth({ mode }: { mode: Mode }) {
  const copy = COPY[mode];
  const params = useSearchParams();
  const toast = useToast();
  const returnTo = safeReturnTo(params.get('returnTo'));
  const redirectError = messageFor(params.get('error'));
  const id = useId();

  const [email, setEmail] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [agree, setAgree] = useState(false);
  const [agreeError, setAgreeError] = useState(false);
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cool, setCool] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );

  const startCool = () => {
    if (timer.current) clearInterval(timer.current);
    setCool(RESEND_SECONDS);
    timer.current = setInterval(() => {
      setCool((c) => {
        if (c <= 1 && timer.current) clearInterval(timer.current);
        return Math.max(0, c - 1);
      });
    }, 1000);
  };

  const request = async (address: string): Promise<boolean> => {
    setPending(true);
    setError(null);
    try {
      const { error: apiError } = await browserApi.POST('/auth/email/start', {
        body: { email: address, returnTo },
      });
      if (apiError) {
        setError(messageFor(codeOf(apiError)));
        return false;
      }
      return true;
    } catch {
      setError(messageFor('NETWORK'));
      return false;
    } finally {
      setPending(false);
    }
  };

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = email.trim();
    const badEmail = !EMAIL.test(address);
    const badAgree = mode === 'signup' && !agree;
    setInvalid(badEmail);
    setAgreeError(badAgree);
    if (badEmail || badAgree) return;
    if (await request(address)) {
      setSentTo(address);
      startCool();
    }
  }

  const resend = async () => {
    if (!sentTo || cool > 0) return;
    if (await request(sentTo)) {
      startCool();
      toast('A new link is on its way');
    }
  };

  if (sentTo) {
    return (
      <div className="inbox" role="status">
        <span className="env" aria-hidden="true">
          <svg
            width="32"
            height="32"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#101114"
            strokeWidth="2"
          >
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="M3 7l9 6 9-6" />
          </svg>
        </span>
        <strong className="disp" style={{ fontSize: 36 }}>
          Check your inbox
        </strong>
        <span style={{ lineHeight: 1.55 }}>
          We sent a {copy.linkKind} link to <strong>{maskEmail(sentTo)}</strong>. Open it on this
          device to continue. The link works once and expires in 15 minutes.
        </span>
        {error ? (
          <span className="em" role="alert">
            {error}
          </span>
        ) : null}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-o"
            disabled={cool > 0 || pending}
            onClick={() => void resend()}
          >
            {cool > 0 ? `Resend in ${String(cool)}s` : pending ? 'Sending link…' : 'Resend link'}
          </button>
          <button
            type="button"
            className="linkbtn"
            onClick={() => {
              if (timer.current) clearInterval(timer.current);
              setCool(0);
              setError(null);
              setSentTo(null);
            }}
          >
            Use a different email
          </button>
        </div>
        <span className="small">
          Can’t find it? Check spam or promotions. Too many requests are rate-limited for your
          security.
        </span>
      </div>
    );
  }

  const googleHref = apiUrl(`/auth/google/start?${new URLSearchParams({ returnTo }).toString()}`);
  const shownError = error ?? redirectError;

  return (
    <>
      {shownError ? (
        <div className="notice warn" role="alert">
          <div>{shownError}</div>
        </div>
      ) : null}
      <a href={googleHref} className="gbtn">
        <GoogleMark />
        {copy.google}
      </a>
      <div className="or">{copy.or}</div>
      <form
        onSubmit={(e) => void onSubmit(e)}
        noValidate
        style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
      >
        <label className="fld2">
          Email address
          <input
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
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
        {mode === 'signup' ? (
          <>
            <label className="chk2">
              <input
                type="checkbox"
                checked={agree}
                aria-invalid={agreeError || undefined}
                onChange={() => {
                  setAgree(!agree);
                  setAgreeError(false);
                }}
              />
              <span>
                I agree to the <Link href="/policies/terms">terms</Link> and{' '}
                <Link href="/policies/privacy">privacy policy</Link>.
              </span>
            </label>
            {agreeError ? (
              <span
                className="em"
                role="alert"
                style={{ color: '#B3261E', fontWeight: 700, fontSize: 13 }}
              >
                Please accept the terms to continue.
              </span>
            ) : null}
          </>
        ) : null}
        <button
          type="submit"
          className="btn"
          style={{ justifyContent: 'center' }}
          disabled={pending}
        >
          {pending ? <span className="spin" aria-hidden="true" /> : null}
          {pending ? 'Sending link…' : copy.submit}
        </button>
      </form>
      {mode === 'login' ? (
        <div className="notice info">
          <div>
            <strong>Just want to order?</strong> You don’t need an account.{' '}
            <Link href="/shop" style={{ fontWeight: 800 }}>
              Check out as a guest
            </Link>{' '}
            and track with your order number.
          </div>
        </div>
      ) : null}
    </>
  );
}

function GoogleMark() {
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
