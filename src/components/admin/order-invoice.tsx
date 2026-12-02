'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import { dhakaDateTime, STAFF_PAYMENT_TEXT, type AdminOrder } from '@/lib/admin/orders';
import { apiMessage } from '@/lib/auth/messages';
import { formatTaka } from '@/lib/money';
import { SHOP_NAME } from '@/lib/site';

import { NoPermission, useAdmin } from './admin-shell';

/** Printable invoice (FR-10). Uses the order's own snapshot, so later price changes never show. */
export function OrderInvoice({ orderId }: { orderId: string }) {
  const { can } = useAdmin();
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const allowed = can('ORDERS_VIEW');

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    void browserApi
      .GET('/admin/orders/{id}', { params: { path: { id: orderId } } })
      .then(({ data, error: apiError }) => {
        if (cancelled) return;
        if (data) setOrder(data);
        else setError(apiMessage(apiError));
      })
      .catch(() => {
        if (!cancelled) setError(apiMessage(null));
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, orderId]);

  if (!allowed) return <NoPermission what="view orders" />;
  if (error) return <FormMessage tone="error">{error}</FormMessage>;
  if (!order) return <p className="text-muted-foreground text-sm">Loading…</p>;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-2 print:hidden">
        <Button onClick={() => window.print()}>Print</Button>
        <Button asChild variant="outline">
          <Link href={`/admin/orders/${order.id}`}>Back to order</Link>
        </Button>
      </div>
      {!order.contactVisible ? (
        <p className="text-muted-foreground text-sm print:hidden">
          The delivery address is hidden because your account has limited customer access.
        </p>
      ) : null}

      <InvoiceSheet order={order} />
    </div>
  );
}

/** One order's invoice. The bulk page prints several, each starting on a new sheet. */
export function InvoiceSheet({ order }: { order: AdminOrder }) {
  return (
    <article className="bg-background flex flex-col gap-6 rounded-lg border p-6 text-sm print:border-0 print:p-0">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xl font-semibold">{SHOP_NAME}</p>
          <p className="text-muted-foreground">Invoice</p>
        </div>
        <div className="text-right">
          <p className="font-mono text-base font-semibold">{order.orderNumber}</p>
          <p>{dhakaDateTime.format(new Date(order.placedAt))}</p>
        </div>
      </header>

      <section>
        <h2 className="text-muted-foreground mb-1 text-xs font-medium uppercase">Deliver to</h2>
        <p className="font-medium">{order.customer.name}</p>
        {order.customer.phone ? <p>{order.customer.phone}</p> : null}
        {order.address.line ? <p>{order.address.line}</p> : null}
        <p>
          {[order.address.upazila, order.address.district, order.address.division]
            .filter(Boolean)
            .join(', ')}
        </p>
        {order.address.deliveryInstructions ? (
          <p>Note: {order.address.deliveryInstructions}</p>
        ) : null}
      </section>

      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b text-left">
            <th scope="col" className="py-2 font-medium">
              Item
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              Qty
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              Price
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item, index) => (
            <tr key={`${item.sku}-${String(index)}`} className="border-b align-top">
              <td className="py-2">
                {item.productName}
                <span className="text-muted-foreground block text-xs">
                  {item.size} · {item.colour} · {item.sku}
                </span>
                {item.printText ? (
                  <span className="block text-xs">
                    Printed: <strong className="font-mono">{item.printText}</strong>
                    {item.printFee > 0 ? ` (printing ${formatTaka(item.printFee)})` : ''}
                  </span>
                ) : null}
                {item.discount > 0 ? (
                  <span className="block text-xs">
                    {item.offerTitle ?? 'Offer'}: −{formatTaka(item.discount)}
                  </span>
                ) : null}
              </td>
              <td className="py-2 text-right">{item.qty}</td>
              <td className="py-2 text-right">{formatTaka(item.unitPrice)}</td>
              <td className="py-2 text-right">{formatTaka(item.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={3} className="pt-2 text-right font-normal">
              Subtotal
            </th>
            <td className="pt-2 text-right">{formatTaka(order.subtotal)}</td>
          </tr>
          {order.discountTotal - (order.coupon?.discount ?? 0) > 0 ? (
            <tr>
              <th scope="row" colSpan={3} className="text-right font-normal">
                Offer discount
              </th>
              <td className="text-right">
                −{formatTaka(order.discountTotal - (order.coupon?.discount ?? 0))}
              </td>
            </tr>
          ) : null}
          {order.coupon ? (
            <tr>
              <th scope="row" colSpan={3} className="text-right font-normal">
                Code {order.coupon.code}
              </th>
              <td className="text-right">−{formatTaka(order.coupon.discount)}</td>
            </tr>
          ) : null}
          <tr>
            <th scope="row" colSpan={3} className="text-right font-normal">
              Delivery
            </th>
            <td className="text-right">{formatTaka(order.deliveryFee)}</td>
          </tr>
          <tr>
            <th scope="row" colSpan={3} className="pt-1 text-right text-base">
              Total
            </th>
            <td className="pt-1 text-right text-base font-semibold">{formatTaka(order.total)}</td>
          </tr>
        </tfoot>
      </table>

      <p>Payment: Cash on Delivery · {STAFF_PAYMENT_TEXT[order.paymentStatus]}</p>
    </article>
  );
}

/** Most orders fetched at once on the bulk page, so a big selection does not flood the API. */
const FETCH_AT_ONCE = 4;
export const BULK_INVOICE_MAX = 100;

/** Invoices for the orders selected on the list (R2-6, FR-R2-22), one per printed page. */
export function BulkInvoices({ orderIds }: { orderIds: string[] }) {
  const { can } = useAdmin();
  const allowed = can('ORDERS_VIEW');
  const key = orderIds.join(',');
  const [state, setState] = useState<{
    key: string;
    orders: (AdminOrder | null)[];
    failed: number;
  } | null>(null);

  useEffect(() => {
    if (!allowed || orderIds.length === 0) return;
    let cancelled = false;
    const ids = orderIds.slice(0, BULK_INVOICE_MAX);
    const orders: (AdminOrder | null)[] = ids.map(() => null);
    let failed = 0;
    let next = 0;
    async function worker() {
      while (!cancelled && next < ids.length) {
        const index = next++;
        try {
          const { data } = await browserApi.GET('/admin/orders/{id}', {
            params: { path: { id: ids[index] ?? '' } },
          });
          if (data) orders[index] = data;
          else failed++;
        } catch {
          failed++;
        }
      }
    }
    void Promise.all(Array.from({ length: Math.min(FETCH_AT_ONCE, ids.length) }, worker)).then(
      () => {
        if (!cancelled) setState({ key, orders, failed });
      },
    );
    return () => {
      cancelled = true;
    };
    // `key` stands for `orderIds`, so a new array with the same ids does not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed, key]);

  if (!allowed) return <NoPermission what="view orders" />;
  if (orderIds.length === 0) {
    return (
      <FormMessage tone="error">
        No orders were chosen. Select orders on the list, then choose Print invoices.
      </FormMessage>
    );
  }
  const loaded = state?.key === key ? state : null;
  if (!loaded) {
    return (
      <p className="text-muted-foreground text-sm">
        Loading {Math.min(orderIds.length, BULK_INVOICE_MAX)} invoices…
      </p>
    );
  }
  const orders = loaded.orders.filter((o): o is AdminOrder => o !== null);
  const hidden = orders.some((o) => !o.contactVisible);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Button onClick={() => window.print()} disabled={orders.length === 0}>
          Print {orders.length} {orders.length === 1 ? 'invoice' : 'invoices'}
        </Button>
        <Button asChild variant="outline">
          <Link href="/admin/orders">Back to orders</Link>
        </Button>
      </div>
      {loaded.failed > 0 ? (
        <FormMessage tone="error">
          {loaded.failed} {loaded.failed === 1 ? 'order' : 'orders'} could not be loaded and{' '}
          {loaded.failed === 1 ? 'is' : 'are'} left out.
        </FormMessage>
      ) : null}
      {orderIds.length > BULK_INVOICE_MAX ? (
        <FormMessage tone="error">
          Only the first {BULK_INVOICE_MAX} orders are shown. Print the rest separately.
        </FormMessage>
      ) : null}
      {hidden ? (
        <p className="text-muted-foreground text-sm print:hidden">
          Delivery addresses are hidden because your account has limited customer access.
        </p>
      ) : null}
      {orders.map((order) => (
        <div key={order.id} className="break-after-page last:break-after-auto">
          <InvoiceSheet order={order} />
        </div>
      ))}
    </div>
  );
}
