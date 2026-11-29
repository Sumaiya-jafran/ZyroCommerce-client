import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4 py-16 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-muted-foreground">
        This page or product does not exist, or is no longer for sale.
      </p>
      <Link href="/shop" className="text-sm font-medium underline underline-offset-4">
        Browse all jerseys
      </Link>
    </main>
  );
}
