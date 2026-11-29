'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { browserApi } from '@/lib/api/browser';
import {
  BULK_TARGETS,
  CHANNEL_TEXT,
  dhakaDateTime,
  STAFF_PAYMENT_TEXT,
  STAFF_STATUS_TEXT,
  STATUS_ACTION,
  type AdminOrderList,
  type OrderStatus,
} from '@/lib/admin/orders';
import { apiMessage } from '@/lib/auth/messages';
import { formatTaka } from '@/lib/money';
import { cn } from '@/lib/utils';

import { NoPermission, useAdmin } from './admin-shell';
import { SelectField, TextField } from './field';

const STATUSES = Object.keys(STAFF_STATUS_TEXT) as OrderStatus[];

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const tone =
    status === 'PENDING' || status === 'ON_HOLD'
      ? 'bg-amber-500/15 text-amber-900 dark:text-amber-200'
      : status === 'CANCELLED' || status === 'RETURNED' || status === 'FAILED'
        ? 'bg-muted text-muted-foreground'
        : status === 'DELIVERED'
          ? 'bg-emerald-600/10 text-emerald-800 dark:text-emerald-300'
          : 'bg-sky-600/10 text-sky-900 dark:text-sky-200';
  return (
    <span className={cn('rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap', tone)}>
      {STAFF_STATUS_TEXT[status]}
    </span>
  );
}

/** Orders with search, status filter, the phone-check queue and bulk status changes (FR-10). */
export function OrderList() {
  const { can } = useAdmin();
  const params = useSearchParams();
  const router = useRouter();
  const queue = params.get('queue') === 'phone-confirm' ? 'phone-confirm' : undefined;
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [status, setStatus] = useState<OrderStatus | ''>('');
  const [page, setPage] = useState(1);
  const [list, setList] = useState<AdminOrderList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkMessage, setBulkMessage] = useState<Message>(null);
  const [version, setVersion] = useState(0);
  const allowed = can('ORDERS_VIEW');
  const canUpdate = can('ORDERS_UPDATE');

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    void browserApi
      .GET('/admin/orders', {
        params: {
          query: {
            page,
            ...(submitted ? { q: submitted } : {}),
            ...(status && !queue ? { status } : {}),
            ...(queue ? { queue } : {}),
          },
        },
      })
      .then(({ data, error: apiError }) => {
        if (cancelled) return;
        if (data) {
          setList(data);
          setError(null);
          setSelected(new Set());
        } else setError(apiMessage(apiError));
      })
      .catch(() => {
        if (!cancelled) setError(apiMessage(null));
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, page, submitted, status, queue, version]);

  if (!allowed) return <NoPermission what="view orders" />;
  const pages = list ? Math.max(1, Math.ceil(list.total / list.pageSize)) : 1;
  const toggle = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <nav aria-label="Order views" className="bg-muted flex rounded-md p-1 text-sm">
          {[
            { href: '/admin/orders', label: 'All orders', active: !queue },
            {
              href: '/admin/orders?queue=phone-confirm',
              label: 'Phone checks',
              active: Boolean(queue),
            },
          ].map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={tab.active ? 'page' : undefined}
              onClick={() => {
                setPage(1);
              }}
              className={cn(
                'rounded px-3 py-1.5',
                tab.active ? 'bg-background font-medium shadow-xs' : 'text-muted-foreground',
              )}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
        <span className="flex-1" />
        {can('ORDERS_CREATE_MANUAL') ? (
          <Button asChild>
            <Link href="/admin/orders/new">New order</Link>
          </Button>
        ) : null}
      </div>
      {queue ? (
        <p className="text-muted-foreground text-sm">
          Risky orders waiting for a phone call, oldest first. Unconfirmed orders are cancelled
          automatically after 48 hours.
        </p>
      ) : null}

      <form
        role="search"
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setSubmitted(query.trim());
        }}
      >
        <label htmlFor="order-search" className="sr-only">
          Search orders
        </label>
        <Input
          id="order-search"
          type="search"
          placeholder={
            can('CUSTOMERS_VIEW_FULL') ? 'Order number, name or phone' : 'Order number or name'
          }
          value={query}
          maxLength={100}
          onChange={(e) => {
            setQuery(e.target.value);
          }}
        />
        {!queue ? (
          <>
            <label htmlFor="order-status" className="sr-only">
              Status
            </label>
            <select
              id="order-status"
              className="border-input bg-background h-11 rounded-md border px-2 text-sm md:h-10"
              value={status}
              onChange={(e) => {
                setPage(1);
                setStatus(e.target.value as OrderStatus | '');
              }}
            >
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STAFF_STATUS_TEXT[s]}
                </option>
              ))}
            </select>
          </>
        ) : null}
        <Button type="submit" variant="secondary" className="h-11 md:h-10">
          Search
        </Button>
      </form>

      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      {!list && !error ? <p className="text-muted-foreground text-sm">Loading…</p> : null}
      {list?.items.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {queue ? 'No orders are waiting for a phone check.' : 'No orders match.'}
        </p>
      ) : null}

      {bulkMessage ? <FormMessage tone={bulkMessage.tone}>{bulkMessage.text}</FormMessage> : null}
      {canUpdate && selected.size > 0 ? (
        <BulkBar
          ids={[...selected]}
          onDone={(result) => {
            setBulkMessage(result);
            setVersion((v) => v + 1);
          }}
        />
      ) : null}

      {list && list.items.length > 0 ? (
        <ul className="bg-background divide-y rounded-lg border">
          {list.items.map((o) => (
            <li key={o.id} className="flex items-start gap-3 p-3">
              {canUpdate ? (
                <input
                  type="checkbox"
                  className="mt-1 size-5 shrink-0"
                  aria-label={`Select ${o.orderNumber}`}
                  checked={selected.has(o.id)}
                  onChange={() => {
                    toggle(o.id);
                  }}
                />
              ) : null}
              <button
                type="button"
                className="flex min-w-0 flex-1 flex-col gap-1 text-left"
                onClick={() => {
                  router.push(`/admin/orders/${o.id}`);
                }}
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-medium">{o.orderNumber}</span>
                  <OrderStatusBadge status={o.status} />
                  {o.awaitingPhoneCheck ? (
                    <span className="rounded bg-red-600/10 px-2 py-0.5 text-xs font-medium text-red-800 dark:text-red-300">
                      Call first
                    </span>
                  ) : null}
                </span>
                <span className="text-sm">
                  {o.customerName} · {o.district}
                </span>
                <span className="text-muted-foreground text-xs">
                  {dhakaDateTime.format(new Date(o.placedAt))} · {o.itemCount}{' '}
                  {o.itemCount === 1 ? 'item' : 'items'} · {STAFF_PAYMENT_TEXT[o.paymentStatus]}
                  {o.channel !== 'STOREFRONT' ? ` · ${CHANNEL_TEXT[o.channel]}` : ''}
                </span>
              </button>
              <span className="shrink-0 text-sm font-medium">{formatTaka(o.total)}</span>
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

type Message = { tone: 'error' | 'success'; text: string } | null;

function BulkBar({ ids, onDone }: { ids: string[]; onDone: (result: Message) => void }) {
  const [to, setTo] = useState<OrderStatus>('CONFIRMED');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  async function apply() {
    if (to === 'CANCELLED' && reason.trim().length < 3) {
      setMessage({ tone: 'error', text: 'Say why these orders are cancelled.' });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const { data, error } = await browserApi.POST('/admin/orders/bulk-status', {
        body: { orderIds: ids, to, ...(to === 'CANCELLED' ? { cancelReason: reason.trim() } : {}) },
      });
      if (!data) {
        setMessage({ tone: 'error', text: apiMessage(error) });
        return;
      }
      const failed = data.results.filter((r) => !r.ok);
      const done = data.results.length - failed.length;
      onDone(
        failed.length === 0
          ? { tone: 'success', text: `Updated ${String(done)} ${done === 1 ? 'order' : 'orders'}.` }
          : {
              tone: 'error',
              text: `Updated ${String(done)}. Not changed: ${failed
                .map((f) => `${f.orderNumber ?? 'unknown'} (${f.message ?? f.code ?? 'error'})`)
                .join('; ')}`,
            },
      );
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-background sticky top-0 z-10 flex flex-col gap-3 rounded-lg border p-3 shadow-sm">
      <p className="text-sm font-medium">
        {ids.length} {ids.length === 1 ? 'order' : 'orders'} selected
      </p>
      <div className="grid gap-3 sm:grid-cols-[12rem_1fr_auto] sm:items-end">
        <SelectField
          id="bulk-to"
          label="Change to"
          options={BULK_TARGETS.map((s) => ({ value: s, label: STATUS_ACTION[s] }))}
          value={to}
          onChange={(e) => {
            setTo(e.target.value as OrderStatus);
          }}
        />
        {to === 'CANCELLED' ? (
          <TextField
            id="bulk-reason"
            label="Reason"
            maxLength={300}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
            }}
          />
        ) : (
          <span />
        )}
        <Button disabled={busy} onClick={() => void apply()}>
          {busy ? 'Updating…' : 'Apply'}
        </Button>
      </div>
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
    </div>
  );
}
