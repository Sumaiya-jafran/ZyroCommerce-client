'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { browserApi } from '@/lib/api/browser';
import { dhakaDateTime, type CustomerList as List } from '@/lib/admin/orders';
import { apiMessage } from '@/lib/auth/messages';
import { formatTaka } from '@/lib/money';

import { NoPermission, useAdmin } from './admin-shell';

/** Customers with order counts and spend (FR-15). */
export function CustomerList() {
  const { can } = useAdmin();
  const allowed = can('CUSTOMERS_VIEW_LIMITED');
  const full = can('CUSTOMERS_VIEW_FULL');
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [blockedOnly, setBlockedOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [list, setList] = useState<List | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    void browserApi
      .GET('/admin/customers', {
        params: {
          query: {
            page,
            ...(submitted ? { q: submitted } : {}),
            ...(blockedOnly ? { blocked: 'true' } : {}),
          },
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
  }, [allowed, page, submitted, blockedOnly]);

  if (!allowed) return <NoPermission what="view customers" />;
  const pages = list ? Math.max(1, Math.ceil(list.total / list.pageSize)) : 1;

  return (
    <div className="flex flex-col gap-4">
      <form
        role="search"
        className="flex flex-col gap-2 sm:flex-row sm:items-center"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setSubmitted(query.trim());
        }}
      >
        <label htmlFor="customer-search" className="sr-only">
          Search customers
        </label>
        <Input
          id="customer-search"
          type="search"
          placeholder={full ? 'Name, phone or email' : 'Name'}
          value={query}
          maxLength={100}
          onChange={(e) => {
            setQuery(e.target.value);
          }}
        />
        <label className="flex items-center gap-2 text-sm whitespace-nowrap">
          <input
            type="checkbox"
            className="size-4"
            checked={blockedOnly}
            onChange={(e) => {
              setPage(1);
              setBlockedOnly(e.target.checked);
            }}
          />
          Blocked only
        </label>
        <Button type="submit" variant="secondary" className="h-11 md:h-10">
          Search
        </Button>
      </form>
      {!full ? (
        <p className="text-muted-foreground text-sm">
          Your access shows names and orders only, not phone numbers or addresses.
        </p>
      ) : null}
      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      {!list && !error ? <p className="text-muted-foreground text-sm">Loading…</p> : null}
      {list?.items.length === 0 ? (
        <p className="text-muted-foreground text-sm">No customers match.</p>
      ) : null}
      {list && list.items.length > 0 ? (
        <ul className="bg-background divide-y rounded-lg border">
          {list.items.map((c) => (
            <li key={c.id}>
              <Link
                href={`/admin/customers/${c.id}`}
                className="hover:bg-muted/50 flex items-center gap-3 p-3"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 font-medium">
                    {c.name}
                    {c.blocked ? (
                      <span className="rounded bg-red-600/10 px-2 py-0.5 text-xs text-red-800 dark:text-red-300">
                        Blocked
                      </span>
                    ) : null}
                  </span>
                  <span className="text-muted-foreground block text-xs">
                    {c.phone ? `${c.phone} · ` : ''}
                    {c.orderCount} {c.orderCount === 1 ? 'order' : 'orders'}
                    {c.lastOrderAt
                      ? ` · last ${dhakaDateTime.format(new Date(c.lastOrderAt))}`
                      : ''}
                  </span>
                </span>
                <span className="shrink-0 text-sm">{formatTaka(c.totalSpent)}</span>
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
