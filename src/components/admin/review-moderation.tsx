'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { FormMessage } from '@/components/auth/form-message';
import { Button } from '@/components/ui/button';
import { browserApi } from '@/lib/api/browser';
import type { paths } from '@/lib/api/schema';
import { apiMessage } from '@/lib/auth/messages';
import { cn } from '@/lib/utils';

import { NoPermission, useAdmin } from './admin-shell';

type List = paths['/admin/reviews']['get']['responses'][200]['content']['application/json'];
type Review = List['items'][number];
type Tab = 'PENDING' | 'APPROVED' | 'REJECTED' | 'FEATURED';

const TABS: { id: Tab; label: string }[] = [
  { id: 'PENDING', label: 'Waiting' },
  { id: 'APPROVED', label: 'Approved' },
  { id: 'FEATURED', label: 'On the homepage' },
  { id: 'REJECTED', label: 'Rejected' },
];

const dateTime = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Dhaka',
});

const query = (tab: Tab, page: number) =>
  tab === 'FEATURED'
    ? { status: 'APPROVED' as const, featured: 'true' as const, page }
    : { status: tab, page };

/**
 * Review moderation (R2-5, FR-R2-17 and 21): nothing is public until approved here; approved
 * reviews can be put on the homepage. Waiting reviews come oldest first.
 */
export function ReviewModeration() {
  const { can } = useAdmin();
  const allowed = can('REVIEWS_MANAGE');
  const [tab, setTab] = useState<Tab>('PENDING');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<List | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    browserApi
      .GET('/admin/reviews', { params: { query: query(tab, page) } })
      .then(({ data: body, error: apiError }) => {
        if (cancelled) return;
        if (body) {
          setData(body);
          setError(null);
        } else setError(apiMessage(apiError));
      })
      .catch(() => {
        if (!cancelled) setError(apiMessage(null));
      });
    return () => {
      cancelled = true;
    };
  }, [allowed, tab, page, version]);

  if (!allowed) return <NoPermission what="moderate reviews" />;

  const counts = data?.counts;
  const countOf = (t: Tab) => (!counts ? null : t === 'FEATURED' ? counts.featured : counts[t]);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  const changed = (text: string) => {
    setNotice(text);
    setVersion((v) => v + 1);
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm">
        Only customers whose order with the jersey was delivered can write a review. Nothing shows
        on the shop until you approve it. Approved reviews you put on the homepage show there, six
        at most, newest first.
      </p>
      <div role="tablist" aria-label="Reviews" className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const n = countOf(t.id);
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={cn(
                'rounded-full border px-3 py-1.5 text-sm font-medium',
                tab === t.id ? 'bg-foreground text-background' : 'bg-background',
              )}
              onClick={() => {
                setTab(t.id);
                setPage(1);
                setNotice(null);
              }}
            >
              {t.label}
              {n !== null ? ` (${String(n)})` : ''}
            </button>
          );
        })}
      </div>
      {notice ? <FormMessage tone="success">{notice}</FormMessage> : null}
      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      {!data && !error ? <p className="text-muted-foreground text-sm">Loading…</p> : null}
      {data?.items.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {tab === 'PENDING' ? 'No reviews are waiting. All caught up.' : 'No reviews here.'}
        </p>
      ) : null}
      {data && data.items.length > 0 ? (
        <ul className="bg-background divide-y rounded-lg border">
          {data.items.map((r) => (
            <ReviewRow key={r.id} review={r} onChanged={changed} />
          ))}
        </ul>
      ) : null}
      {pages > 1 ? (
        <div className="flex items-center gap-3">
          <Button
            size="sm"
            variant="outline"
            disabled={page <= 1}
            onClick={() => {
              setPage((p) => p - 1);
            }}
          >
            Previous
          </Button>
          <span className="text-muted-foreground text-sm">
            Page {page} of {pages}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= pages}
            onClick={() => {
              setPage((p) => p + 1);
            }}
          >
            Next
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function ReviewRow({ review, onChanged }: { review: Review; onChanged: (text: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState(review.staffNote ?? '');

  async function patch(
    body: { status?: 'APPROVED' | 'REJECTED'; featured?: boolean; staffNote?: string | null },
    text: string,
  ) {
    setBusy(true);
    setError(null);
    try {
      const { data, error: apiError } = await browserApi.PATCH('/admin/reviews/{id}', {
        params: { path: { id: review.id } },
        body,
      });
      if (data) onChanged(text);
      else setError(apiMessage(apiError));
    } catch {
      setError(apiMessage(null));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="font-semibold" aria-label={`${String(review.rating)} out of 5 stars`}>
          {'★'.repeat(review.rating)}
          <span className="text-muted-foreground">{'★'.repeat(5 - review.rating)}</span>
        </span>
        <Link
          href={`/products/${review.product.slug}`}
          className="font-medium underline"
          target="_blank"
        >
          {review.product.name}
        </Link>
        {review.featured ? (
          <span className="rounded bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-900 dark:text-amber-200">
            On the homepage
          </span>
        ) : null}
      </div>
      <p className="text-sm whitespace-pre-line">{review.body}</p>
      <p className="text-muted-foreground text-xs">
        Shown as {review.authorName}
        {review.customerEmail ? ` · ${review.customerEmail}` : ''} · written{' '}
        {dateTime.format(new Date(review.updatedAt))}
        {review.staffNote ? ` · Note: ${review.staffNote}` : ''}
      </p>
      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
      {rejecting ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void patch(
              { status: 'REJECTED', staffNote: note.trim() === '' ? null : note.trim() },
              'Review rejected. It is not shown on the shop.',
            );
          }}
        >
          <label className="flex min-w-60 flex-1 flex-col gap-1 text-xs">
            Note for staff (optional, never shown to the customer)
            <input
              className="bg-background rounded-md border px-2 py-1.5 text-sm"
              value={note}
              maxLength={300}
              onChange={(e) => {
                setNote(e.target.value);
              }}
            />
          </label>
          <Button size="sm" variant="destructive" type="submit" disabled={busy}>
            Reject review
          </Button>
          <Button
            size="sm"
            variant="ghost"
            type="button"
            onClick={() => {
              setRejecting(false);
            }}
          >
            Cancel
          </Button>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          {review.status !== 'APPROVED' ? (
            <Button
              size="sm"
              disabled={busy}
              onClick={() => void patch({ status: 'APPROVED' }, 'Review approved and published.')}
            >
              Approve
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() =>
                void patch(
                  { featured: !review.featured },
                  review.featured
                    ? 'Review taken off the homepage.'
                    : 'Review added to the homepage.',
                )
              }
            >
              {review.featured ? 'Remove from homepage' : 'Show on homepage'}
            </Button>
          )}
          {review.status === 'PENDING' ? (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() =>
                void patch(
                  { status: 'APPROVED', featured: true },
                  'Review approved and added to the homepage.',
                )
              }
            >
              Approve and show on homepage
            </Button>
          ) : null}
          {review.status !== 'REJECTED' ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setRejecting(true);
              }}
            >
              {review.status === 'APPROVED' ? 'Unpublish' : 'Reject'}
            </Button>
          ) : null}
        </div>
      )}
    </li>
  );
}
