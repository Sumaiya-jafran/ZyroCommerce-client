import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { AuthShell } from '@/components/auth/auth-shell';
import { SignupForm } from '@/components/auth/login-form';

export const metadata: Metadata = { title: 'Create account', robots: { index: false } };

/**
 * Sign up (design J-Signup): Google, or name, email and password (A-111). The account is ready
 * at once, with no email to confirm. Phone and address are collected at checkout (A-104).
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
        Save your addresses and see every order’s status. Sign up with Google, or with your email
        and a password.
      </p>
      <Suspense fallback={null}>
        <SignupForm />
      </Suspense>
    </AuthShell>
  );
}
