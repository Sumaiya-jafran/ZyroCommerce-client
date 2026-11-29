import type { Metadata } from 'next';

import { AdminLoginForm } from '@/components/admin/admin-login-form';
import { AuthCard } from '@/components/auth/auth-card';

export const metadata: Metadata = { title: 'Sign in' };

export default function AdminLoginPage() {
  return (
    <AuthCard title="Admin sign-in" description="For the shop owner and staff.">
      <AdminLoginForm />
    </AuthCard>
  );
}
