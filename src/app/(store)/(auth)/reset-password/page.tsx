import type { Metadata } from 'next';
import Link from 'next/link';

import { AuthShell } from '@/components/auth/auth-shell';
import { CustomerResetPasswordForm } from '@/components/auth/password-reset-forms';

export const metadata: Metadata = {
  title: 'Choose a new password',
  robots: { index: false },
  // The token is in the fragment, but keep the full URL out of Referer headers regardless.
  referrer: 'no-referrer',
};

export default function ResetPasswordPage() {
  return (
    <AuthShell artTitle="Back in the game.">
      <div className="auth-top">
        <Link href="/login" className="linkbtn" style={{ color: '#101114' }}>
          ← Back to log in
        </Link>
      </div>
      <h1 className="disp" id="auth-h">
        New password
      </h1>
      <p>Choose a password for your account. You’ll use it with your email to log in.</p>
      <CustomerResetPasswordForm />
    </AuthShell>
  );
}
