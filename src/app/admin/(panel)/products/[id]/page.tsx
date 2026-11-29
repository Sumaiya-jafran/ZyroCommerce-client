import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';

import { ProductEditor } from '@/components/admin/product-editor';

export const metadata: Metadata = { title: 'Edit product' };

export default function EditProductPage({ params }: PageProps<'/admin/products/[id]'>) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
      <Link href="/admin/products" className="text-muted-foreground text-sm hover:underline">
        Products
      </Link>
      <h1 className="mt-1 mb-6 text-2xl font-semibold tracking-tight">Edit product</h1>
      <Suspense fallback={<p className="text-muted-foreground text-sm">Loading…</p>}>
        <EditorFromParams params={params} />
      </Suspense>
    </main>
  );
}

async function EditorFromParams({
  params,
}: {
  params: PageProps<'/admin/products/[id]'>['params'];
}) {
  const { id } = await params;
  // key: a fresh editor when Duplicate navigates to the copy.
  return <ProductEditor key={id} productId={id} />;
}
