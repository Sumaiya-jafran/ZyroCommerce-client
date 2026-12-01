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
    </div>
  );
}
