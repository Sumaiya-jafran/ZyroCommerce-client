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
  type CourierOption,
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

/**
 * Orders with search, status filter, the phone-check queue and bulk actions on the selected
 * orders: status change (FR-10), invoices, CSV and courier booking (R2-6, FR-R2-22 to 24).
 */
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
      {selected.size > 0 && list ? (
        <BulkBar
          ids={list.items.filter((o) => selected.has(o.id)).map((o) => o.id)}
          canUpdate={canUpdate}
          canShip={canUpdate && can('COURIERS_MANAGE')}
          onClear={() => {
            setSelected(new Set());
          }}
          onDone={(result) => {
            setBulkMessage(result);
            setVersion((v) => v + 1);
          }}
        />
      ) : null}

      {list && list.items.length > 0 ? (
        <label className="flex items-center gap-2 self-start text-sm">
          <input
            type="checkbox"
            className="size-5"
            checked={list.items.every((o) => selected.has(o.id))}
            onChange={(e) => {
              setSelected(e.target.checked ? new Set(list.items.map((o) => o.id)) : new Set());
            }}
          />
          Select all on this page
        </label>
      ) : null}

      {list && list.items.length > 0 ? (
        <ul className="bg-background divide-y rounded-lg border">
          {list.items.map((o) => (
            <li key={o.id} className="flex items-start gap-3 p-3">
              <input
                type="checkbox"
                className="mt-1 size-5 shrink-0"
                aria-label={`Select ${o.orderNumber}`}
                checked={selected.has(o.id)}
                onChange={() => {
                  toggle(o.id);
                }}
              />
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

export function BulkBar({
  ids,
  canUpdate,
  canShip,
  onClear,
  onDone,
}: {
  ids: string[];
  canUpdate: boolean;
  canShip: boolean;
  onClear: () => void;
  onDone: (result: Message) => void;
}) {
  const [to, setTo] = useState<OrderStatus>('CONFIRMED');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<'status' | 'csv' | 'ship' | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const [couriers, setCouriers] = useState<CourierOption[]>([]);
  const [courier, setCourier] = useState<CourierOption['provider'] | ''>('');
  const count = `${String(ids.length)} ${ids.length === 1 ? 'order' : 'orders'}`;

  useEffect(() => {
    if (!canShip) return;
    let cancelled = false;
    void browserApi
      .GET('/admin/couriers')
      .then(({ data }) => {
        if (cancelled || !data) return;
        // Pathao, Steadfast and RedX are listed before their keys are added; only connected ones book.
        const usable = data.items.filter((c) => c.connected);
        setCouriers(usable);
        setCourier((current) => current || (usable[0]?.provider ?? ''));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [canShip]);

  async function applyStatus() {
    if (to === 'CANCELLED' && reason.trim().length < 3) {
      setMessage({ tone: 'error', text: 'Say why these orders are cancelled.' });
      return;
    }
    setBusy('status');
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
      setBusy(null);
    }
  }

  async function downloadCsv() {
    setBusy('csv');
    setMessage(null);
    try {
      const { data, error, response } = await browserApi.POST('/admin/orders/export', {
        body: { orderIds: ids },
        parseAs: 'blob',
      });
      if (!data) {
        setMessage({ tone: 'error', text: apiMessage(error) });
        return;
      }
      const name =
        /filename="([^"]+)"/.exec(response.headers.get('content-disposition') ?? '')?.[1] ??
        `zyrocommerce-orders-${new Date().toISOString().slice(0, 10)}.csv`;
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      link.click();
      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);
      setMessage({ tone: 'success', text: `Downloaded ${count} as CSV.` });
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(null);
    }
  }

  async function book() {
    if (!courier) return;
    setBusy('ship');
    setMessage(null);
    try {
      const { data, error } = await browserApi.POST('/admin/orders/bulk-shipments', {
        body: { orderIds: ids, courier },
      });
      if (!data) {
        setMessage({ tone: 'error', text: apiMessage(error) });
        return;
      }
      const booked = data.results.filter((r) => r.outcome === 'BOOKED').length;
      const queued = data.results.filter((r) => r.outcome === 'QUEUED').length;
      const failed = data.results.filter((r) => r.outcome === 'REFUSED' || r.outcome === 'ERROR');
      const parts = [
        `Booked ${String(booked)}.`,
        queued > 0
          ? `${String(queued)} queued: the courier did not answer, so they are retried automatically.`
          : '',
        failed.length > 0
          ? `Not booked: ${failed
              .map((f) => `${f.orderNumber ?? 'unknown'} (${f.message ?? f.code ?? 'error'})`)
              .join('; ')}`
          : '',
      ].filter(Boolean);
      onDone({ tone: failed.length > 0 ? 'error' : 'success', text: parts.join(' ') });
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="bg-background sticky top-0 z-10 flex flex-col gap-3 rounded-lg border p-3 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm font-medium">{count} selected</p>
        <Button asChild size="sm" variant="outline">
          <Link href={`/admin/orders/invoices?ids=${ids.join(',')}`} target="_blank">
            Print invoices
          </Link>
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy !== null}
          onClick={() => void downloadCsv()}
        >
          {busy === 'csv' ? 'Preparing…' : 'Download CSV'}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClear}>
          Clear
        </Button>
      </div>
      {canShip && couriers.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-[12rem_auto] sm:items-end">
          <SelectField
            id="bulk-courier"
            label="Courier"
            options={couriers.map((c) => ({ value: c.provider, label: c.label }))}
            value={courier}
            onChange={(e) => {
              setCourier(e.target.value as CourierOption['provider']);
            }}
          />
          <Button
            variant="outline"
            disabled={busy !== null || !courier}
            onClick={() => void book()}
          >
            {busy === 'ship' ? 'Booking…' : `Book ${count} with courier`}
          </Button>
        </div>
      ) : null}
      {canUpdate ? (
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
          <Button disabled={busy !== null} onClick={() => void applyStatus()}>
            {busy === 'status' ? 'Updating…' : 'Apply'}
          </Button>
        </div>
      ) : null}
      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}
    </div>
  );
}
