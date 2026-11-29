'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { OrderDetails } from '@/components/orders/order-details';
import { browserApi } from '@/lib/api/browser';
import type { OrderView } from '@/lib/cart/types';

export function AccountOrder({ orderNumber }: { orderNumber: string }) {
  const router = useRouter();
  const [order, setOrder] = useState<OrderView | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void browserApi
      .GET('/account/orders/{orderNumber}', { params: { path: { orderNumber } } })
      .then(({ data, response }) => {
        if (cancelled) return;
        if (data) setOrder(data);
        else if (response.status === 401)
          router.replace(`/login?returnTo=/account/orders/${orderNumber}`);
        else setMissing(true);
      });
    return () => {
      cancelled = true;
    };
  }, [orderNumber, router]);

  if (missing) return <p className="mt-4 text-sm">We could not find this order in your account.</p>;
  if (!order) return <p className="text-muted-foreground mt-4 text-sm">Loading…</p>;
  return (
    <div className="mt-4">
      <OrderDetails order={order} />
    </div>
  );
}
