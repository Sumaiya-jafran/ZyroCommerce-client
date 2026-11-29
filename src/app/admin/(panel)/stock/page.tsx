import type { Metadata } from 'next';

import { StockAttention } from '@/components/admin/stock-attention';

export const metadata: Metadata = { title: 'Stock' };

export default function AdminStockPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="mb-2 text-2xl font-semibold tracking-tight">Stock</h1>
      <p className="text-muted-foreground mb-6 text-sm">
        Every change needs a reason and a note, and is kept in each size’s history.
      </p>
      <StockAttention />
    </main>
  );
}
