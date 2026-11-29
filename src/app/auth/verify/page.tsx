import type { Metadata } from 'next';

import { AuthCard } from '@/components/auth/auth-card';
import { VerifyLink } from '@/components/auth/verify-link';

export const metadata: Metadata = {
  title: 'Finish signing in',
  robots: { index: false },
  // The token is in the fragment, but keep the full URL out of Referer headers regardless.
  referrer: 'no-referrer',
};

export default function VerifyPage() {
  return (
    <AuthCard title="Finish signing in" description="Press the button to sign in on this device.">
      <VerifyLink />
    </AuthCard>
  );
}
