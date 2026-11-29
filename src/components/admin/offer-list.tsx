'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import { OFFER_STATE_TEXT, type AdminOfferList, type OfferState } from '@/lib/admin/offers';
import { apiMessage } from '@/lib/auth/messages';
import { offerLabel } from '@/lib/offers';

import { NoPermission, useAdmin } from './admin-shell';

const dateTime = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Dhaka',
});

export function OfferStateBadge({ state }: { state: OfferState }) {
  const tone =
    state === 'LIVE'
      ? 'bg-emerald-600/10 text-emerald-800 dark:text-emerald-300'
      : state === 'SCHEDULED'
        ? 'bg-sky-500/15 text-sky-900 dark:text-sky-200'
        : state === 'DRAFT'
          ? 'bg-amber-500/15 text-amber-900 dark:text-amber-200'
          : 'bg-muted text-muted-foreground';
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-medium ${tone}`}>
      {OFFER_STATE_TEXT[state]}
    </span>
  );
}

/** Admin offer list (FR-R2-01): every offer that is not archived, latest end first. */
export function OfferList() {
  const { can } = useAdmin();
  const allowed = can('OFFERS_MANAGE');
  const [archived, setArchived] = useState(false);
  const [list, setList] = useState<AdminOfferList | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    void browserApi
      .GET('/admin/offers', { params: { query: archived ? { status: 'ARCHIVED' } : {} } })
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
  }, [allowed, archived]);

  if (!allowed) return <NoPermission what="manage offers" />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild>
          <Link href="/admin/offers/new">New offer</Link>
        </Button>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4"
            checked={archived}
            onChange={(e) => {
              setList(null);
              setArchived(e.target.checked);
            }}
          />
          Show archived offers
        </label>
      </div>
      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      {!list && !error ? <p className="text-muted-foreground text-sm">Loading…</p> : null}
      {list?.items.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {archived ? 'No archived offers.' : 'No offers yet. Create the first one.'}
        </p>
      ) : null}
      {list && list.items.length > 0 ? (
        <ul className="bg-background divide-y rounded-lg border">
          {list.items.map((o) => (
            <li key={o.id}>
              <Link
                href={`/admin/offers/${o.id}`}
                className="hover:bg-muted/50 flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{o.title}</span>
                  <span className="text-muted-foreground block text-xs">
                    {offerLabel(o)} · {o.productCount} product{o.productCount === 1 ? '' : 's'}
                    {o.hasBanner ? '' : ' · no banner'}
                  </span>
                </span>
                <span className="text-muted-foreground text-xs">
                  {dateTime.format(new Date(o.startsAt))} – {dateTime.format(new Date(o.endsAt))}
                </span>
                <OfferStateBadge state={o.state} />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
