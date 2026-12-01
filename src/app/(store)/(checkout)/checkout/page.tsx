import type { Metadata } from 'next';

import { CheckoutForm } from '@/components/cart/checkout-form';

export const metadata: Metadata = { title: 'Checkout', robots: { index: false } };

export default function CheckoutPage() {
  return (
    <main className="wrap page">
      <CheckoutForm />
    </main>
  );
}
