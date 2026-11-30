'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiUrl, browserApi } from '@/lib/api/browser';
import { STATUS_TEXT, type AdminProductList, type ProductStatus } from '@/lib/admin/types';
import { apiMessage } from '@/lib/auth/messages';
import { formatTaka } from '@/lib/money';

import { NoPermission, useAdmin } from './admin-shell';

const STATUSES: ProductStatus[] = ['DRAFT', 'PUBLISHED', 'ARCHIVED'];

export function StatusBadge({ status }: { status: ProductStatus }) {
  const tone =
    status === 'PUBLISHED'
      ? 'bg-emerald-600/10 text-emerald-800 dark:text-emerald-300'
      : status === 'DRAFT'
        ? 'bg-amber-500/15 text-amber-900 dark:text-amber-200'
        : 'bg-muted text-muted-foreground';
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-medium ${tone}`}>{STATUS_TEXT[status]}</span>
  );
}

/** Admin product list with search (name, web address or SKU) and a status filter. */
export function ProductList() {
  const { can } = useAdmin();
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [status, setStatus] = useState<ProductStatus | ''>('');
  const [page, setPage] = useState(1);
  const [list, setList] = useState<AdminProductList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const allowed = can('PRODUCTS_MANAGE');

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    void browserApi
      .GET('/admin/catalog/products', {
        params: {
          query: { page, ...(submitted ? { q: submitted } : {}), ...(status ? { status } : {}) },
        },
      })
      .then(({ data, error: apiError }) => {
        if (cancelled) return;
        if (data) {
          setList(data);
          setError(null);
        } else setError(apiMessage(apiError));
      })
      .catch(() => {
        if (!cancelled) setError(apiMessage(null));
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, page, submitted, status]);

  if (!allowed) return <NoPermission what="manage products" />;

  const pages = list ? Math.max(1, Math.ceil(list.total / list.pageSize)) : 1;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href="/admin/products/new">New product</Link>
        </Button>
        <Button asChild variant="outline">
          <a href={apiUrl('/admin/catalog/products/export.csv')} download>
            Download CSV
          </a>
        </Button>
        <Button asChild variant="outline">
          <Link href="/admin/products/import">Import CSV</Link>
        </Button>
      </div>
      <form
        role="search"
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setSubmitted(query.trim());
        }}
      >
        <label htmlFor="product-search" className="sr-only">
          Search products
        </label>
        <Input
          id="product-search"
          type="search"
          placeholder="Name, web address or SKU"
          value={query}
          maxLength={100}
          onChange={(e) => {
            setQuery(e.target.value);
          }}
        />
        <label htmlFor="product-status" className="sr-only">
          Status
        </label>
        <select
          id="product-status"
          className="border-input bg-background h-11 rounded-md border px-2 text-sm md:h-10"
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value as ProductStatus | '');
          }}
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_TEXT[s]}
            </option>
          ))}
        </select>
        <Button type="submit" variant="secondary" className="h-11 md:h-10">
          Search
        </Button>
      </form>

      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      {!list && !error ? <p className="text-muted-foreground text-sm">Loading…</p> : null}
      {list?.items.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {submitted || status ? 'No products match.' : 'No products yet. Add the first one.'}
        </p>
      ) : null}

      {list && list.items.length > 0 ? (
        <ul className="bg-background divide-y rounded-lg border">
          {list.items.map((p) => (
            <li key={p.id}>
              <Link
                href={`/admin/products/${p.id}`}
                className="hover:bg-muted/50 flex items-center gap-3 p-3"
              >
                {p.imageUrl ? (
                  // Admin thumbnails: small, and the API already serves resized WebP.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.imageUrl}
                    alt=""
                    className="bg-muted size-14 shrink-0 rounded object-cover"
                  />
                ) : (
                  <span className="bg-muted size-14 shrink-0 rounded" aria-hidden="true" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.name}</span>
                  <span className="text-muted-foreground block text-xs">
                    {p.category} · {p.variantCount} {p.variantCount === 1 ? 'size' : 'sizes'} ·{' '}
                    {p.stockTotal} in stock
                    {p.lowStockCount > 0 ? (
                      <span className="text-amber-800 dark:text-amber-300">
                        {' '}
                        · {p.lowStockCount} low
                      </span>
                    ) : null}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1 text-sm">
                  <span>{formatTaka(p.salePrice ?? p.originalPrice)}</span>
                  <StatusBadge status={p.status} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {list && pages > 1 ? (
        <nav aria-label="Pages" className="flex items-center justify-between text-sm">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => {
              setPage((p) => p - 1);
            }}
          >
            Previous
          </Button>
          <span>
            Page {page} of {pages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= pages}
            onClick={() => {
              setPage((p) => p + 1);
            }}
          >
            Next
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
