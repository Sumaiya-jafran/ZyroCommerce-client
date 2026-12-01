import Link from 'next/link';

import type { OrderView } from '@/lib/cart/types';
import { formatTaka } from '@/lib/money';

export const ORDER_STATUS_TEXT: Record<OrderView['status'], string> = {
  PENDING: 'Order received',
  CONFIRMED: 'Confirmed',
  PROCESSING: 'Being packed',
  SHIPPED: 'With the courier',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  RETURNED: 'Returned',
  FAILED: 'Delivery attempt failed',
  ON_HOLD: 'On hold',
};

export const PAYMENT_STATUS_TEXT: Record<OrderView['paymentStatus'], string> = {
  UNPAID: 'Pay on delivery',
  PENDING: 'Payment pending',
  PAID: 'Paid',
  FAILED: 'Payment failed',
  REFUNDED: 'Refunded',
  PARTIALLY_REFUNDED: 'Partly refunded',
};

/** The courier's latest news, in the shopper's words. */
export const PARCEL_STATUS_TEXT: Record<string, string> = {
  BOOKED: 'Waiting for the courier to pick it up',
  PICKED_UP: 'Picked up by the courier',
  IN_TRANSIT: 'On the way',
  OUT_FOR_DELIVERY: 'Out for delivery today',
  DELIVERED: 'Delivered',
  DELIVERY_FAILED: 'The courier could not deliver it',
  RETURNED: 'Returned to the shop',
  CANCELLED: 'Courier booking cancelled',
  NEEDS_ATTENTION: 'With the courier; we will update you soon',
};

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

export function OrderDetails({ order }: { order: OrderView }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-muted-foreground text-sm">Order</p>
          <p className="text-xl font-semibold tracking-tight">{order.orderNumber}</p>
        </div>
        <p className="rounded-full border px-3 py-1 text-sm font-medium">
          {ORDER_STATUS_TEXT[order.status]}
        </p>
      </div>

      <section aria-labelledby="items-heading">
        <h2 id="items-heading" className="mb-2 font-medium">
          Items
        </h2>
        <ul className="divide-y border-y text-sm">
          {order.items.map((item, index) => (
            <li key={`${item.sku}-${String(index)}`} className="flex justify-between gap-3 py-3">
              <span>
                {item.qty} ×{' '}
                <Link href={`/products/${item.productSlug}`} className="hover:underline">
                  {item.productName}
                </Link>{' '}
                <span className="text-muted-foreground">
                  ({item.size}, {item.colour})
                </span>
                {item.printText ? (
                  <span className="text-muted-foreground block text-xs">
                    Printed: <strong className="font-semibold">{item.printText}</strong>
                    {item.printFee > 0 ? ` (printing ${formatTaka(item.printFee)})` : ''}
                  </span>
                ) : null}
              </span>
              <span className="flex shrink-0 flex-col items-end">
                {formatTaka(item.lineTotal)}
                {item.discount > 0 ? (
                  <span className="text-xs text-emerald-800 dark:text-emerald-300">
                    {item.offerTitle ?? 'Offer'}: −{formatTaka(item.discount)}
                  </span>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 flex flex-col gap-1 text-sm">
          <div className="flex justify-between">
            <dt>Items</dt>
            <dd>{formatTaka(order.subtotal)}</dd>
          </div>
          {order.discountTotal - (order.coupon?.discount ?? 0) > 0 ? (
            <div className="flex justify-between">
              <dt>Offer savings</dt>
              <dd>−{formatTaka(order.discountTotal - (order.coupon?.discount ?? 0))}</dd>
            </div>
          ) : null}
          {order.coupon ? (
            <div className="flex justify-between">
              <dt>Code {order.coupon.code}</dt>
              <dd>−{formatTaka(order.coupon.discount)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between">
            <dt>Delivery</dt>
            <dd>{formatTaka(order.deliveryFee)}</dd>
          </div>
          <div className="flex justify-between font-semibold">
            <dt>Total</dt>
            <dd>{formatTaka(order.total)}</dd>
          </div>
          <div className="text-muted-foreground flex justify-between">
            <dt>Payment</dt>
            <dd>{PAYMENT_STATUS_TEXT[order.paymentStatus]} (Cash on Delivery)</dd>
          </div>
        </dl>
      </section>

      {order.shipment ? (
        <section aria-labelledby="parcel-heading" className="rounded-lg border p-4 text-sm">
          <h2 id="parcel-heading" className="mb-2 font-medium">
            Your parcel
          </h2>
          <p>
            {order.shipment.carrier}
            {order.shipment.trackingCode ? (
              <>
                {' '}
                · Tracking id <span className="font-mono">{order.shipment.trackingCode}</span>
              </>
            ) : null}
          </p>
          {order.shipment.trackingStatus ? (
            <p className="text-muted-foreground">
              {PARCEL_STATUS_TEXT[order.shipment.trackingStatus] ?? order.shipment.trackingStatus}
            </p>
          ) : null}
        </section>
      ) : null}

      <section aria-labelledby="delivery-to-heading" className="text-sm">
        <h2 id="delivery-to-heading" className="mb-2 font-medium">
          Delivering to
        </h2>
        <p>{order.customer.name}</p>
        <p>{order.customer.phone}</p>
        <p>{order.address.line}</p>
        <p>
          {order.address.upazila}, {order.address.district}, {order.address.division}
        </p>
        {order.address.deliveryInstructions ? (
          <p className="text-muted-foreground">Note: {order.address.deliveryInstructions}</p>
        ) : null}
      </section>

      <section aria-labelledby="timeline-heading" className="text-sm">
        <h2 id="timeline-heading" className="mb-2 font-medium">
          Progress
        </h2>
        <ol className="flex flex-col gap-1">
          {order.timeline.map((step, i) => (
            <li key={`${step.status}-${String(i)}`} className="flex justify-between gap-3">
              <span>{ORDER_STATUS_TEXT[step.status]}</span>
              <time className="text-muted-foreground" dateTime={step.at}>
                {dateFormat.format(new Date(step.at))}
              </time>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
