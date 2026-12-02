import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { AuthShell } from '@/components/auth/auth-shell';
import { CustomerForgotPasswordForm } from '@/components/auth/password-reset-forms';

export const metadata: Metadata = { title: 'Forgot password', robots: { index: false } };

/** Ask for a password reset link (A-111). Also how a Google-only account adds a password. */
export default function ForgotPasswordPage() {
  return (
    <AuthShell artTitle="Back in the game.">
      <div className="auth-top">
        <Link href="/login" className="linkbtn" style={{ color: '#101114' }}>
          ← Back to log in
        </Link>
      </div>
      <h1 className="disp" id="auth-h">
        Forgot password
      </h1>
      <p>
        Enter your account email and we’ll send you a link to choose a new password. Signed up with
        Google before? Use this to add a password too.
      </p>
      <Suspense fallback={null}>
        <CustomerForgotPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
