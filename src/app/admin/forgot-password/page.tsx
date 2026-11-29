import type { Metadata } from 'next';

import { ForgotPasswordForm } from '@/components/admin/forgot-password-form';
import { AuthCard } from '@/components/auth/auth-card';

export const metadata: Metadata = { title: 'Reset password' };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Reset your password"
      description="We will email you a link to choose a new one."
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
