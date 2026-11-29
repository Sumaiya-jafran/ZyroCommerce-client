import type { Metadata } from 'next';

import { CheckoutForm } from '@/components/cart/checkout-form';

export const metadata: Metadata = { title: 'Checkout', robots: { index: false } };

export default function CheckoutPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="mb-2 text-2xl font-semibold tracking-tight">Checkout</h1>
      <p className="text-muted-foreground mb-6 text-sm">
        Cash on Delivery: you pay when the parcel arrives. No account needed.
      </p>
      <CheckoutForm />
    </main>
  );
}
