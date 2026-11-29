import type { Metadata } from 'next';
import Link from 'next/link';

import { ProductEditor } from '@/components/admin/product-editor';

export const metadata: Metadata = { title: 'New product' };

export default function NewProductPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
      <Link href="/admin/products" className="text-muted-foreground text-sm hover:underline">
        Products
      </Link>
      <h1 className="mt-1 mb-6 text-2xl font-semibold tracking-tight">New product</h1>
      <ProductEditor />
    </main>
  );
}
