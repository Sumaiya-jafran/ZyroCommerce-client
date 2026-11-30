import type { Metadata } from 'next';
import Link from 'next/link';

import { ProductImport } from '@/components/admin/product-import';

export const metadata: Metadata = { title: 'Import products' };

export default function ImportProductsPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
      <Link href="/admin/products" className="text-muted-foreground text-sm hover:underline">
        Products
      </Link>
      <h1 className="mt-1 mb-6 text-2xl font-semibold tracking-tight">Import products from CSV</h1>
      <ProductImport />
    </main>
  );
}
