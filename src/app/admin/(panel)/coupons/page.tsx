import type { Metadata } from 'next';

import { CouponManager } from '@/components/admin/coupon-manager';

export const metadata: Metadata = { title: 'Coupons' };

export default function AdminCouponsPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Coupons</h1>
      <CouponManager />
    </main>
  );
}
