'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import {
  buildRefundBody,
  CHANNEL_TEXT,
  dhakaDateTime,
  REFUND_METHODS,
  RISK_TEXT,
  STAFF_PAYMENT_TEXT,
  STAFF_STATUS_TEXT,
  STATUS_ACTION,
  type AdminOrder,
  type OrderStatus,
  type RefundMethod,
} from '@/lib/admin/orders';
import { apiMessage } from '@/lib/auth/messages';
import { formatTaka } from '@/lib/money';

import { NoPermission, useAdmin } from './admin-shell';
import { SelectField, TextField } from './field';
import { OrderStatusBadge } from './order-list';
import { OrderShipping } from './order-shipping';

type Message = { tone: 'error' | 'success'; text: string } | null;
type Result = { data?: AdminOrder; error?: unknown };

/** One order for staff: details, status actions, phone check, cash, refunds and timeline. */
export function OrderAdmin({ orderId }: { orderId: string }) {
  const { can } = useAdmin();
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);
  const allowed = can('ORDERS_VIEW');

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    void browserApi
      .GET('/admin/orders/{id}', { params: { path: { id: orderId } } })
      .then(({ data, error, response }) => {
        if (cancelled) return;
        if (data) setOrder(data);
        else
          setLoadError(response.status === 404 ? 'This order does not exist.' : apiMessage(error));
      })
      .catch(() => {
        if (!cancelled) setLoadError(apiMessage(null));
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, orderId]);

  if (!allowed) return <NoPermission what="view orders" />;
  if (loadError) return <FormMessage tone="error">{loadError}</FormMessage>;
  if (!order) return <p className="text-muted-foreground text-sm">Loading…</p>;

  async function run(action: () => Promise<Result>, done: string): Promise<boolean> {
    setBusy(true);
    setMessage(null);
    try {
      const { data, error } = await action();
      if (data) {
        setOrder(data);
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

  async function reload() {
    const { data } = await browserApi.GET('/admin/orders/{id}', {
      params: { path: { id: orderId } },
    });
    if (data) {
      setOrder(data);
      setMessage(null); // the delivery panel shows its own result
    }
  }

  const id = order.id;
  const awaitingCall = order.risk.needsPhoneConfirm && order.risk.phoneConfirmedAt === null;
  const refundable = order.paidAmount - order.refundedAmount;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-mono text-lg font-semibold">{order.orderNumber}</h2>
        <OrderStatusBadge status={order.status} />
        <span className="text-muted-foreground text-sm">
          {STAFF_PAYMENT_TEXT[order.paymentStatus]}
        </span>
        <span className="flex-1" />
        <Button asChild variant="outline" size="sm">
          <Link href={`/admin/orders/${id}/invoice`}>Invoice</Link>
        </Button>
      </div>
      <p className="text-muted-foreground -mt-4 text-sm">
        {dhakaDateTime.format(new Date(order.placedAt))} · {CHANNEL_TEXT[order.channel]}
        {order.createdBy ? ` by ${order.createdBy}` : ''}
      </p>

      {message ? <FormMessage tone={message.tone}>{message.text}</FormMessage> : null}

      {awaitingCall ? (
        <PhoneCheck
          order={order}
          canCall={can('ORDERS_UPDATE') && can('CUSTOMERS_VIEW_FULL')}
          busy={busy}
          onSubmit={(result, note) =>
            run(
              () =>
                browserApi.POST('/admin/orders/{id}/phone-check', {
                  params: { path: { id } },
                  body: { result, confirmOrder: true, ...(note ? { note } : {}) },
                }),
              result === 'CONFIRMED'
                ? 'Phone confirmed and order confirmed.'
                : result === 'REJECTED'
                  ? 'Order cancelled: the customer did not place it.'
                  : 'Noted. The order stays in the phone-check queue.',
            )
          }
        />
      ) : null}

      {can('ORDERS_UPDATE') && order.nextStatuses.length > 0 ? (
        <StatusActions
          order={order}
          busy={busy}
          onChange={(to, note, cancelReason, faulty) =>
            run(
              () =>
                browserApi.POST('/admin/orders/{id}/status', {
                  params: { path: { id } },
                  body: {
                    to,
                    ...(note ? { note } : {}),
                    ...(cancelReason ? { cancelReason } : {}),
                    ...(faulty ? { faulty: true } : {}),
                  },
                }),
              `Order is now: ${STAFF_STATUS_TEXT[to]}.`,
            )
          }
        />
      ) : null}

      {can('ORDERS_UPDATE') && order.status === 'DELIVERED' && order.paymentStatus === 'UNPAID' ? (
        <section className="bg-background flex flex-wrap items-center gap-3 rounded-lg border p-4">
          <p className="flex-1 text-sm">
            Has the courier or customer paid the {formatTaka(order.total)} cash?
          </p>
          <Button
            disabled={busy}
            onClick={() =>
              void run(
                () =>
                  browserApi.POST('/admin/orders/{id}/cash-received', {
                    params: { path: { id } },
                  }),
                'Cash recorded. The order is paid.',
              )
            }
          >
            Cash received
          </Button>
        </section>
      ) : null}

      <OrderShipping
        order={order}
        canShip={can('ORDERS_UPDATE') && can('COURIERS_MANAGE')}
        onChanged={reload}
      />

      <div className="grid gap-6 md:grid-cols-2">
        <section
          aria-labelledby="customer-heading"
          className="bg-background flex flex-col gap-1 rounded-lg border p-4 text-sm"
        >
          <h3 id="customer-heading" className="mb-1 font-semibold">
            Customer
          </h3>
          <p className="font-medium">{order.customer.name}</p>
          {order.contactVisible ? (
            <>
              {order.customer.phone ? (
                <a
                  href={`tel:${order.customer.phone.replace(/-/g, '')}`}
                  className="underline underline-offset-4"
                >
                  {order.customer.phone}
                </a>
              ) : null}
              {order.customer.email ? <p>{order.customer.email}</p> : null}
              <p className="mt-2">{order.address.line}</p>
              <p>
                {order.address.upazila}, {order.address.district}, {order.address.division}
              </p>
              {order.address.deliveryInstructions ? (
                <p className="text-muted-foreground">Note: {order.address.deliveryInstructions}</p>
              ) : null}
            </>
          ) : (
            <p className="text-muted-foreground">
              {order.address.district}, {order.address.division}. Phone and address need full
              customer access.
            </p>
          )}
          {can('CUSTOMERS_VIEW_LIMITED') ? (
            <Link
              href={`/admin/customers/${order.customerId}`}
              className="mt-2 underline underline-offset-4"
            >
              Customer history
            </Link>
          ) : null}
        </section>

        <section
          aria-labelledby="risk-heading"
          className="bg-background flex flex-col gap-1 rounded-lg border p-4 text-sm"
        >
          <h3 id="risk-heading" className="mb-1 font-semibold">
            Risk score {order.risk.score}
          </h3>
          {order.risk.reasons.length === 0 ? (
            <p className="text-muted-foreground">No warning signs.</p>
          ) : (
            <ul className="list-inside list-disc">
              {order.risk.reasons.map((r) => (
                <li key={r}>{RISK_TEXT[r] ?? r}</li>
              ))}
            </ul>
          )}
          {order.risk.phoneConfirmedAt ? (
            <p className="mt-1">
              Phone confirmed by {order.risk.phoneConfirmedBy ?? 'staff'},{' '}
              {dhakaDateTime.format(new Date(order.risk.phoneConfirmedAt))}
            </p>
          ) : null}
          {order.cancelReason ? <p className="mt-1">Cancelled: {order.cancelReason}</p> : null}
        </section>
      </div>

      <section aria-labelledby="items-heading" className="bg-background rounded-lg border p-4">
        <h3 id="items-heading" className="mb-3 font-semibold">
          Items
        </h3>
        {order.hasPrintedItems && ['PENDING', 'CONFIRMED', 'PROCESSING'].includes(order.status) ? (
          <div className="mb-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
            <p className="font-medium">Print before packing</p>
            <ul className="mt-1 list-disc pl-5">
              {order.items
                .filter((item) => item.printText)
                .map((item, index) => (
                  <li key={`${item.sku}-print-${String(index)}`}>
                    {item.qty} × <strong className="font-mono">{item.printText}</strong> on{' '}
                    {item.productName} ({item.size}, {item.colour})
                  </li>
                ))}
            </ul>
            <p className="mt-1 text-xs">Printed jerseys can only be returned when faulty.</p>
          </div>
        ) : null}
        <ul className="divide-y text-sm">
          {order.items.map((item, index) => (
            <li key={`${item.sku}-${String(index)}`} className="flex gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{item.productName}</span>
                <span className="text-muted-foreground block text-xs">
                  {item.size} · {item.colour} · <span className="font-mono">{item.sku}</span>
                </span>
                {item.printText ? (
                  <span className="mt-1 inline-flex items-center gap-2 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
                    Print: <strong className="font-mono tracking-wide">{item.printText}</strong>
                    {item.printFee > 0 ? <span>+{formatTaka(item.printFee)}</span> : null}
                  </span>
                ) : null}
                {item.discount > 0 ? (
                  <span className="block text-xs text-emerald-800 dark:text-emerald-300">
                    {item.offerTitle ?? 'Offer'}: −{formatTaka(item.discount)}
                  </span>
                ) : null}
              </span>
              <span className="text-right whitespace-nowrap">
                {item.qty} × {formatTaka(item.unitPrice)}
                <span className="block font-medium">{formatTaka(item.lineTotal)}</span>
              </span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 grid grid-cols-[1fr_auto] gap-1 border-t pt-3 text-sm">
          <dt>Subtotal</dt>
          <dd className="text-right">{formatTaka(order.subtotal)}</dd>
          {order.discountTotal - (order.coupon?.discount ?? 0) > 0 ? (
            <>
              <dt>Offer discount</dt>
              <dd className="text-right">
                −{formatTaka(order.discountTotal - (order.coupon?.discount ?? 0))}
              </dd>
            </>
          ) : null}
          {order.coupon ? (
            <>
              <dt>Code {order.coupon.code}</dt>
              <dd className="text-right">−{formatTaka(order.coupon.discount)}</dd>
            </>
          ) : null}
          <dt>Delivery</dt>
          <dd className="text-right">{formatTaka(order.deliveryFee)}</dd>
          <dt className="font-semibold">Total (COD)</dt>
          <dd className="text-right font-semibold">{formatTaka(order.total)}</dd>
          {order.paidAmount > 0 ? (
            <>
              <dt>Paid</dt>
              <dd className="text-right">{formatTaka(order.paidAmount)}</dd>
            </>
          ) : null}
          {order.refundedAmount > 0 ? (
            <>
              <dt>Refunded</dt>
              <dd className="text-right">{formatTaka(order.refundedAmount)}</dd>
            </>
          ) : null}
        </dl>
      </section>

      {can('REFUNDS_MANAGE') && refundable > 0 ? (
        <RefundForm
          remaining={refundable}
          busy={busy}
          onSubmit={(body) =>
            run(
              () =>
                browserApi.POST('/admin/orders/{id}/refunds', {
                  params: { path: { id } },
                  body,
                }),
              'Refund recorded.',
            )
          }
        />
      ) : null}

      <section aria-labelledby="timeline-heading" className="bg-background rounded-lg border p-4">
        <h3 id="timeline-heading" className="mb-3 font-semibold">
          History
        </h3>
        <ol className="flex flex-col gap-3 text-sm">
          {order.timeline.map((e, index) => (
            <li key={`${e.at}-${String(index)}`} className="border-l-2 pl-3">
              <p className="font-medium">
                {e.kind === 'status'
                  ? STAFF_STATUS_TEXT[e.text as OrderStatus]
                  : e.kind === 'payment'
                    ? `Payment: ${STAFF_PAYMENT_TEXT[e.text as AdminOrder['paymentStatus']]}`
                    : e.text}
              </p>
              <p className="text-muted-foreground text-xs">
                {dhakaDateTime.format(new Date(e.at))} · {e.by}
                {e.note ? ` · ${e.note}` : ''}
              </p>
            </li>
          ))}
        </ol>
        {order.refunds.length > 0 ? (
          <ul className="mt-3 border-t pt-3 text-sm">
            {order.refunds.map((r) => (
              <li key={r.at}>
                Refund {formatTaka(r.amount)} by {r.method}, {r.reason} ({r.by},{' '}
                {dhakaDateTime.format(new Date(r.at))})
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}

function StatusActions({
  order,
  busy,
  onChange,
}: {
  order: AdminOrder;
  busy: boolean;
  onChange: (
    to: OrderStatus,
    note: string,
    cancelReason: string,
    faulty: boolean,
  ) => Promise<boolean>;
}) {
  const [pending, setPending] = useState<OrderStatus | null>(null);
  const [note, setNote] = useState('');
  const [faulty, setFaulty] = useState(false);
  // Printed jerseys come back only when faulty (A-105); a failed delivery is not a return.
  const printedReturn =
    pending === 'RETURNED' && order.status === 'DELIVERED' && order.hasPrintedItems;
  const [error, setError] = useState<string | null>(null);
  const targets = order.nextStatuses.filter(
    (s) => s !== 'RETURNED' || order.status !== 'DELIVERED' || order.returnWindowOpen,
  );

  async function submit() {
    if (!pending) return;
    if (pending === 'CANCELLED' && note.trim().length < 3) {
      setError('Say why the order is cancelled.');
      return;
    }
    if (printedReturn && (!faulty || note.trim().length < 3)) {
      setError(
        'Printed jerseys can only be returned when they are faulty. Tick the box and say what is wrong.',
      );
      return;
    }
    setError(null);
    const ok = await onChange(
      pending,
      pending === 'CANCELLED' ? '' : note.trim(),
      pending === 'CANCELLED' ? note.trim() : '',
      printedReturn && faulty,
    );
    if (ok) {
      setPending(null);
      setNote('');
      setFaulty(false);
    }
  }

  return (
    <section
      aria-labelledby="actions-heading"
      className="bg-background flex flex-col gap-3 rounded-lg border p-4"
    >
      <h3 id="actions-heading" className="font-semibold">
        Next step
      </h3>
      <div className="flex flex-wrap gap-2">
        {targets.map((to) => (
          <Button
            key={to}
            size="sm"
            variant={to === 'CANCELLED' || to === 'ON_HOLD' ? 'outline' : 'default'}
            aria-pressed={pending === to}
            disabled={busy}
            onClick={() => {
              setPending(to);
              setError(null);
            }}
          >
            {order.status === 'ON_HOLD' && to !== 'CANCELLED' ? 'Take off hold' : STATUS_ACTION[to]}
          </Button>
        ))}
      </div>
      {order.status === 'DELIVERED' && !order.returnWindowOpen ? (
        <p className="text-muted-foreground text-xs">The return window has closed.</p>
      ) : null}
      {pending ? (
        <div className="flex flex-col gap-3 rounded-md border p-3">
          {printedReturn ? (
            <div className="flex flex-col gap-1 text-sm">
              <p className="text-muted-foreground text-xs">
                This order has printed jerseys. They can only be returned when they are faulty.
              </p>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={faulty}
                  onChange={(e) => {
                    setFaulty(e.target.checked);
                  }}
                />
                The printed items are faulty
              </label>
            </div>
          ) : null}
          <TextField
            id="status-note"
            label={
              pending === 'CANCELLED'
                ? 'Reason for cancelling'
                : printedReturn
                  ? 'What is wrong with them'
                  : 'Note (optional)'
            }
            maxLength={300}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
            }}
          />
          {error ? <FormMessage tone="error">{error}</FormMessage> : null}
          <div className="flex gap-2">
            <Button size="sm" disabled={busy} onClick={() => void submit()}>
              {pending === 'CANCELLED' ? 'Cancel this order' : `${STATUS_ACTION[pending]} now`}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setPending(null);
              }}
            >
              Back
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function PhoneCheck({
  order,
  canCall,
  busy,
  onSubmit,
}: {
  order: AdminOrder;
  canCall: boolean;
  busy: boolean;
  onSubmit: (result: 'CONFIRMED' | 'NO_ANSWER' | 'REJECTED', note: string) => Promise<boolean>;
}) {
  const [note, setNote] = useState('');
  return (
    <section
      aria-labelledby="phone-heading"
      className="flex flex-col gap-3 rounded-lg border border-red-700/30 bg-red-50 p-4 dark:bg-red-950/30"
    >
      <h3 id="phone-heading" className="font-semibold">
        Call the customer before confirming
      </h3>
      {canCall ? (
        <>
          <p className="text-sm">
            Call{' '}
            {order.customer.phone ? (
              <a
                href={`tel:${order.customer.phone.replace(/-/g, '')}`}
                className="font-medium underline underline-offset-4"
              >
                {order.customer.phone}
              </a>
            ) : (
              'the customer'
            )}{' '}
            and check they placed this {formatTaka(order.total)} order.
          </p>
          <TextField
            id="phone-note"
            label="Note (optional)"
            maxLength={500}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
            }}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={busy}
              onClick={() =>
                void onSubmit('CONFIRMED', note.trim()).then((ok) => {
                  if (ok) setNote('');
                })
              }
            >
              Confirmed on the phone
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() =>
                void onSubmit('NO_ANSWER', note.trim()).then((ok) => {
                  if (ok) setNote('');
                })
              }
            >
              No answer
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void onSubmit('REJECTED', note.trim())}
            >
              They did not order
            </Button>
          </div>
        </>
      ) : (
        <p className="text-sm">Someone with full customer access needs to make this call.</p>
      )}
    </section>
  );
}

function RefundForm({
  remaining,
  busy,
  onSubmit,
}: {
  remaining: number;
  busy: boolean;
  onSubmit: (body: { amount: number; reason: string; method: RefundMethod }) => Promise<boolean>;
}) {
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [method, setMethod] = useState<RefundMethod>('cash');
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const result = buildRefundBody(amount, reason, method, remaining);
    if ('error' in result) {
      setError(result.error);
      return;
    }
    setError(null);
    if (await onSubmit(result.body)) {
      setAmount('');
      setReason('');
    }
  }

  return (
    <details className="bg-background rounded-lg border p-4">
      <summary className="cursor-pointer font-semibold">Record a refund</summary>
      <form
        onSubmit={(e) => void submit(e)}
        className="mt-3 grid gap-3 sm:grid-cols-[8rem_10rem_1fr]"
      >
        <TextField
          id="refund-amount"
          label="Amount (৳)"
          hint={`Up to ${formatTaka(remaining)}`}
          inputMode="decimal"
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value);
          }}
        />
        <SelectField
          id="refund-method"
          label="Paid back by"
          options={REFUND_METHODS}
          value={method}
          onChange={(e) => {
            setMethod(e.target.value as RefundMethod);
          }}
        />
        <TextField
          id="refund-reason"
          label="Reason"
          maxLength={300}
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
          }}
        />
        {error ? (
          <div className="sm:col-span-3">
            <FormMessage tone="error">{error}</FormMessage>
          </div>
        ) : null}
        <Button type="submit" size="sm" className="self-start" disabled={busy}>
          Record refund
        </Button>
      </form>
    </details>
  );
}
