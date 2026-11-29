'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { ORDER_STATUS_TEXT } from '@/components/orders/order-details';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import type { paths } from '@/lib/api/schema';
import { formatTaka } from '@/lib/money';

type OrderPage = paths['/account/orders']['get']['responses'][200]['content']['application/json'];
type Address =
  paths['/account/addresses']['get']['responses'][200]['content']['application/json']['addresses'][number];

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });

export function AccountOrders() {
  const [page, setPage] = useState<OrderPage | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void browserApi.GET('/account/orders').then(({ data }) => {
      if (cancelled) return;
      if (data) setPage(data);
      else setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section aria-labelledby="orders-heading" className="flex flex-col gap-3">
      <h2 id="orders-heading" className="text-lg font-semibold">
        Your orders
      </h2>
      {failed ? (
        <p className="text-muted-foreground text-sm">
          Orders could not be loaded. Please try again.
        </p>
      ) : !page ? (
        <p className="text-muted-foreground text-sm">Loading…</p>
      ) : page.items.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No orders yet. Orders you place while signed in appear here.
        </p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {page.items.map((o) => (
            <li key={o.orderNumber}>
              <Link
                href={`/account/orders/${o.orderNumber}`}
                className="hover:bg-muted/50 flex flex-wrap items-center justify-between gap-2 p-4"
              >
                <span>
                  <span className="font-medium">{o.orderNumber}</span>
                  <span className="text-muted-foreground block text-sm">
                    {dateFormat.format(new Date(o.placedAt))} · {o.itemCount}{' '}
                    {o.itemCount === 1 ? 'item' : 'items'} · {formatTaka(o.total)}
                  </span>
                </span>
                <span className="text-sm">{ORDER_STATUS_TEXT[o.status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function SavedAddresses() {
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void browserApi.GET('/account/addresses').then(({ data }) => {
      if (cancelled) return;
      if (data) setAddresses(data.addresses);
      else setError(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function remove(id: string) {
    setError(false);
    const { data } = await browserApi.DELETE('/account/addresses/{id}', {
      params: { path: { id } },
    });
    if (data) setAddresses(data.addresses);
    else setError(true);
  }

  return (
    <section aria-labelledby="addresses-heading" className="flex flex-col gap-3">
      <h2 id="addresses-heading" className="text-lg font-semibold">
        Saved addresses
      </h2>
      {error ? (
        <p className="text-sm text-red-700">Something went wrong. Please try again.</p>
      ) : null}
      {!addresses ? null : addresses.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          None yet. Tick “Save this address” at checkout to keep one here.
        </p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {addresses.map((a) => (
            <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 p-4 text-sm">
              <div>
                <p className="font-medium">
                  {a.recipientName}
                  {a.isDefault ? (
                    <span className="text-muted-foreground font-normal"> (default)</span>
                  ) : null}
                </p>
                <p>{a.phone}</p>
                <p>{a.line}</p>
                <p className="text-muted-foreground">
                  {a.upazila}, {a.district}, {a.division}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => void remove(a.id)}>
                Delete<span className="sr-only"> address {a.line}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
