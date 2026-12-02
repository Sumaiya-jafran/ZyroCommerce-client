import type { Metadata } from 'next';

import { TwoFactorSettings } from '@/components/admin/two-factor-settings';

export const metadata: Metadata = { title: 'Security' };

export default function AdminSecurityPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="mb-2 text-2xl font-semibold tracking-tight">Security</h1>
      <p className="text-muted-foreground mb-6 text-sm">
        Two-step sign-in asks for a code from an app on your phone after your password, so a stolen
        password alone cannot open the admin.
      </p>
      <TwoFactorSettings />
    </main>
  );
}
