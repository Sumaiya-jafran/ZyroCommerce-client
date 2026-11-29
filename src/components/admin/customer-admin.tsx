'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import { dhakaDateTime, type CustomerDetail, type OrderStatus } from '@/lib/admin/orders';
import { apiMessage } from '@/lib/auth/messages';
import { formatTaka } from '@/lib/money';

import { NoPermission, useAdmin } from './admin-shell';
import { TextAreaField, TextField } from './field';
import { OrderStatusBadge } from './order-list';

type Message = { tone: 'error' | 'success'; text: string } | null;

/** One customer: order history, notes, block and unblock (FR-15). */
export function CustomerAdmin({ customerId }: { customerId: string }) {
  const { can } = useAdmin();
  const allowed = can('CUSTOMERS_VIEW_LIMITED');
  const full = can('CUSTOMERS_VIEW_FULL');
  const canBlock = full && can('ORDERS_UPDATE');
  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [blockReason, setBlockReason] = useState('');
  const [blockEmail, setBlockEmail] = useState(false);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    void browserApi
      .GET('/admin/customers/{id}', { params: { path: { id: customerId } } })
      .then(({ data, error, response }) => {
        if (cancelled) return;
        if (data) setCustomer(data);
        else
          setLoadError(
            response.status === 404 ? 'This customer does not exist.' : apiMessage(error),
          );
      })
      .catch(() => {
        if (!cancelled) setLoadError(apiMessage(null));
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, customerId]);

  if (!allowed) return <NoPermission what="view customers" />;
  if (loadError) return <FormMessage tone="error">{loadError}</FormMessage>;
  if (!customer) return <p className="text-muted-foreground text-sm">Loading…</p>;

  async function run(
    action: () => Promise<{ data?: CustomerDetail; error?: unknown }>,
    done: string,
  ): Promise<boolean> {
    setBusy(true);
    setMessage(null);
    try {
      const { data, error } = await action();
      if (data) {
        setCustomer(data);
        setMessage({ tone: 'success', text: done });
        return true;
      }
      setMessage({ tone: 'error', text: apiMessage(error) });
    } catch {
      setMessage({ tone: 'error', text: apiMessage(null) });
    } finally {
      setBusy(false);
    }
    return false;
  }

  const id = customer.id;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="flex flex-wrap items-center gap-2 text-xl font-semibold">
          {customer.name}
          {customer.blocked ? (
            <span className="rounded bg-red-600/10 px-2 py-0.5 text-xs font-medium text-red-800 dark:text-red-300">
              Blocked
            </span>
          ) : null}
        </h2>
        <p className="text-muted-foreground text-sm">
          {customer.phone ? `${customer.phone} · ` : ''}
          {customer.email ? `${customer.email} · ` : ''}
          {customer.orderCount} {customer.orderCount === 1 ? 'order' : 'orders'} ·{' '}
          {formatTaka(customer.totalSpent)} spent
          {customer.hasAccount ? ' · has an account' : ''}
        </p>
      </div>

      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}

      <section aria-labelledby="orders-heading" className="bg-background rounded-lg border p-4">
        <h3 id="orders-heading" className="mb-3 font-semibold">
          Orders
        </h3>
        <ul className="divide-y text-sm">
          {customer.orders.map((o) => (
            <li key={o.id}>
              {can('ORDERS_VIEW') ? (
                <Link
                  href={`/admin/orders/${o.id}`}
                  className="hover:bg-muted/50 flex flex-wrap items-center gap-2 py-2"
                >
                  <OrderRowText order={o} />
                </Link>
              ) : (
                <span className="flex flex-wrap items-center gap-2 py-2">
                  <OrderRowText order={o} />
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="notes-heading"
        className="bg-background flex flex-col gap-3 rounded-lg border p-4"
      >
        <h3 id="notes-heading" className="font-semibold">
          Staff notes
        </h3>
        {customer.notes.length === 0 ? (
          <p className="text-muted-foreground text-sm">No notes yet.</p>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {customer.notes.map((n) => (
              <li key={n.id} className="border-l-2 pl-3">
                <p className="whitespace-pre-line">{n.body}</p>
                <p className="text-muted-foreground text-xs">
                  {n.by}, {dhakaDateTime.format(new Date(n.at))}
                </p>
              </li>
            ))}
          </ul>
        )}
        {full ? (
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (note.trim().length < 2) return;
              void run(
                () =>
                  browserApi.POST('/admin/customers/{id}/notes', {
                    params: { path: { id } },
                    body: { body: note.trim() },
                  }),
                'Note added.',
              ).then((ok) => {
                if (ok) setNote('');
              });
            }}
          >
            <TextAreaField
              id="customer-note"
              label="Add a note"
              hint="Visible to staff only. Do not write card or bank details here."
              maxLength={1000}
              className="[&_textarea]:min-h-20"
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
              }}
            />
            <Button type="submit" size="sm" className="self-start" disabled={busy}>
              Add note
            </Button>
          </form>
        ) : null}
      </section>

      {canBlock ? (
        <section
          aria-labelledby="block-heading"
          className="bg-background flex flex-col gap-3 rounded-lg border p-4"
        >
          <h3 id="block-heading" className="font-semibold">
            {customer.blocked ? 'Blocked' : 'Block this customer'}
          </h3>
          {customer.blocked ? (
            <>
              <p className="text-sm">
                Blocked{' '}
                {customer.blockedAt ? dhakaDateTime.format(new Date(customer.blockedAt)) : ''}
                {customer.blockedReason ? `: ${customer.blockedReason}` : ''}. They cannot order on
                the website.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="self-start"
                disabled={busy}
                onClick={() =>
                  void run(
                    () =>
                      browserApi.POST('/admin/customers/{id}/unblock', {
                        params: { path: { id } },
                      }),
                    'Customer unblocked.',
                  )
                }
              >
                Unblock
              </Button>
            </>
          ) : (
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (blockReason.trim().length < 3) {
                  setMessage({ tone: 'error', text: 'Say why the customer is blocked.' });
                  return;
                }
                void run(
                  () =>
                    browserApi.POST('/admin/customers/{id}/block', {
                      params: { path: { id } },
                      body: { reason: blockReason.trim(), includeEmail: blockEmail },
                    }),
                  'Customer blocked. Their open orders are unchanged.',
                ).then((ok) => {
                  if (ok) setBlockReason('');
                });
              }}
            >
              <p className="text-muted-foreground text-sm">
                Their phone number will be refused at checkout. Open orders are not changed.
              </p>
              <TextField
                id="block-reason"
                label="Reason"
                maxLength={300}
                value={blockReason}
                onChange={(e) => {
                  setBlockReason(e.target.value);
                }}
              />
              {customer.email ? (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4"
                    checked={blockEmail}
                    onChange={(e) => {
                      setBlockEmail(e.target.checked);
                    }}
                  />
                  Also block their email address
                </label>
              ) : null}
              <Button
                type="submit"
                variant="destructive"
                size="sm"
                className="self-start"
                disabled={busy}
              >
                Block customer
              </Button>
            </form>
          )}
        </section>
      ) : null}
    </div>
  );
}

function OrderRowText({ order }: { order: CustomerDetail['orders'][number] }) {
  return (
    <>
      <span className="font-mono">{order.orderNumber}</span>
      <OrderStatusBadge status={order.status as OrderStatus} />
      <span className="text-muted-foreground flex-1 text-xs">
        {dhakaDateTime.format(new Date(order.placedAt))}
      </span>
      <span>{formatTaka(order.total)}</span>
    </>
  );
}
