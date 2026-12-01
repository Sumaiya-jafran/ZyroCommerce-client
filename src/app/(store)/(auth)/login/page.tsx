import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { AuthShell } from '@/components/auth/auth-shell';
import { LoginForm } from '@/components/auth/login-form';

export const metadata: Metadata = { title: 'Log in', robots: { index: false } };

/** Log in (design J-Login): Google or a one-time email link. */
export default function LoginPage() {
  return (
    <AuthShell artTitle="Welcome back.">
      <div className="auth-top">
        <Link href="/" className="linkbtn" style={{ color: '#101114' }}>
          ← Back to shop
        </Link>
        <span className="small">
          New here?{' '}
          <Link href="/signup" style={{ fontWeight: 800 }}>
            Create an account
          </Link>
        </span>
      </div>
      <h1 className="disp" id="auth-h">
        Log in
      </h1>
      <p>Use Google or get a one-time login link by email. No password needed.</p>
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
      <p className="small">
        By continuing you agree to our <Link href="/policies/terms">terms</Link> and{' '}
        <Link href="/policies/privacy">privacy policy</Link>.
      </p>
    </AuthShell>
  );
}
