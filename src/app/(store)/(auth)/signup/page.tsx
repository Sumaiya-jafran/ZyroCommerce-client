import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { AuthShell } from '@/components/auth/auth-shell';
import { SignupForm } from '@/components/auth/login-form';

export const metadata: Metadata = { title: 'Create account', robots: { index: false } };

/**
 * Sign up (design J-Signup). Same Google or email link as log in; the account is created when
 * the link is opened. Name and phone are collected at checkout, not here (A-104).
 */
export default function SignupPage() {
  return (
    <AuthShell artTitle="Join the stands.">
      <div className="auth-top">
        <Link href="/" className="linkbtn" style={{ color: '#101114' }}>
          ← Back to shop
        </Link>
        <span className="small">
          Have an account?{' '}
          <Link href="/login" style={{ fontWeight: 800 }}>
            Log in
          </Link>
        </span>
      </div>
      <h1 className="disp" id="auth-h">
        Create account
      </h1>
      <p>
        Save your addresses and see every order’s status. Sign up with Google or your email. No
        password.
      </p>
      <Suspense fallback={null}>
        <SignupForm />
      </Suspense>
    </AuthShell>
  );
}
