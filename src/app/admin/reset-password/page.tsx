import type { Metadata } from 'next';

import { ResetPasswordForm } from '@/components/admin/reset-password-form';
import { AuthCard } from '@/components/auth/auth-card';

export const metadata: Metadata = { title: 'Choose a new password', referrer: 'no-referrer' };

export default function ResetPasswordPage() {
  return (
    <AuthCard title="Choose a new password">
      <ResetPasswordForm />
    </AuthCard>
  );
}
