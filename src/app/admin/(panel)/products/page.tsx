import type { Metadata } from 'next';

import { ProductList } from '@/components/admin/product-list';

export const metadata: Metadata = { title: 'Products' };

export default function AdminProductsPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Products</h1>
      <ProductList />
    </main>
  );
}
